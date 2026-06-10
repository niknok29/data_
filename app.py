import os
import json
import numpy as np
from flask import Flask, request, jsonify, render_template
from werkzeug.utils import secure_filename
import pandas as pd

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024
ALLOWED_EXTENSIONS = {'xlsx'}


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def safe_json(obj):
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        return float(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    if isinstance(obj, pd.Timestamp):
        return str(obj)
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


def analyze_column(series: pd.Series) -> dict:
    total = len(series)
    non_null = series.dropna()
    null_count = total - len(non_null)

    if len(non_null) == 0:
        return {
            "type": "empty",
            "total": total,
            "null_count": null_count,
            "unique_count": 0,
            "distribution": [],
            "top_answer": None,
            "least_answer": None
        }

    value_counts = non_null.astype(str).str.strip().value_counts()
    unique_count = len(value_counts)

    distribution = []
    for val, cnt in value_counts.items():
        percent = round((cnt / len(non_null)) * 100, 1)
        distribution.append({
            "value": str(val),
            "count": int(cnt),
            "percent": percent
        })

    col_type = "categorical"
    if unique_count > 30 and non_null.dtype in [np.float64, np.int64, float, int]:
        col_type = "numeric"

    return {
        "type": col_type,
        "total": total,
        "null_count": int(null_count),
        "unique_count": int(unique_count),
        "distribution": distribution[:30],
        "top_answer": distribution[0]["value"] if distribution else None,
        "top_answer_percent": distribution[0]["percent"] if distribution else None,
        "least_answer": distribution[-1]["value"] if distribution else None,
        "least_answer_percent": distribution[-1]["percent"] if distribution else None,
    }


def generate_insights(df: pd.DataFrame, columns_analysis: dict) -> list:
    insights = []

    for col, analysis in columns_analysis.items():
        if analysis["type"] == "empty":
            continue
        dist = analysis["distribution"]
        if not dist:
            continue

        top = dist[0]
        if top["percent"] >= 50:
            insights.append({
                "type": "dominant",
                "column": col,
                "text": f'"{col}" sualında respondentlərin {top["percent"]}%-i "{top["value"]}" cavabını seçib.'
            })

        if analysis["unique_count"] == 1:
            insights.append({
                "type": "unanimous",
                "column": col,
                "text": f'"{col}" sualına bütün respondentlər eyni cavab verib: "{top["value"]}".'
            })

        if analysis["null_count"] > 0:
            null_pct = round((analysis["null_count"] / analysis["total"]) * 100, 1)
            if null_pct >= 20:
                insights.append({
                    "type": "missing",
                    "column": col,
                    "text": f'"{col}" sualının {null_pct}%-i cavabsız qalıb.'
                })

    most_diverse = max(
        ((col, a) for col, a in columns_analysis.items() if a["type"] != "empty"),
        key=lambda x: x[1]["unique_count"],
        default=None
    )
    if most_diverse:
        insights.append({
            "type": "diverse",
            "column": most_diverse[0],
            "text": f'Ən çox müxtəlif cavab "{most_diverse[0]}" sualında olub — {most_diverse[1]["unique_count"]} fərqli cavab.'
        })

    least_diverse = min(
        ((col, a) for col, a in columns_analysis.items() if a["type"] != "empty" and a["unique_count"] > 0),
        key=lambda x: x[1]["unique_count"],
        default=None
    )
    if least_diverse and least_diverse[0] != (most_diverse[0] if most_diverse else None):
        insights.append({
            "type": "focused",
            "column": least_diverse[0],
            "text": f'Ən az müxtəlif cavab "{least_diverse[0]}" sualında olub — yalnız {least_diverse[1]["unique_count"]} fərqli cavab.'
        })

    max_null_col = max(
        columns_analysis.items(),
        key=lambda x: x[1]["null_count"],
        default=None
    )
    if max_null_col and max_null_col[1]["null_count"] > 0:
        insights.append({
            "type": "most_missing",
            "column": max_null_col[0],
            "text": f'Ən çox boş cavab "{max_null_col[0]}" sualındadır: {max_null_col[1]["null_count"]} cavab.'
        })

    return insights


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'Fayl tapılmadı'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'Fayl seçilməyib'}), 400

    if not allowed_file(file.filename):
        return jsonify({'error': 'Yalnız .xlsx formatı qəbul edilir'}), 400

    filename = secure_filename(file.filename)
    filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
    file.save(filepath)

    try:
        df = pd.read_excel(filepath, engine='openpyxl')
    except Exception as e:
        return jsonify({'error': f'Excel faylı oxunarkən xəta: {str(e)}'}), 500

    if df.empty:
        return jsonify({'error': 'Excel faylı boşdur'}), 400

    df.columns = [str(col).strip() for col in df.columns]

    total_respondents = len(df)
    total_columns = len(df.columns)
    total_nulls = int(df.isnull().sum().sum())

    columns_analysis = {}
    for col in df.columns:
        columns_analysis[col] = analyze_column(df[col])

    question_columns = [
        col for col, a in columns_analysis.items()
        if a["type"] != "empty"
    ]
    total_questions = len(question_columns)

    insights = generate_insights(df, columns_analysis)

    global_top_answers = []
    global_least_answers = []

    for col, analysis in columns_analysis.items():
        if analysis["distribution"]:
            top = analysis["distribution"][0]
            global_top_answers.append({
                "column": col,
                "value": top["value"],
                "percent": top["percent"],
                "count": top["count"]
            })
            least = analysis["distribution"][-1]
            global_least_answers.append({
                "column": col,
                "value": least["value"],
                "percent": least["percent"],
                "count": least["count"]
            })

    global_top_answers.sort(key=lambda x: x["percent"], reverse=True)
    global_least_answers.sort(key=lambda x: x["percent"])

    result = {
        "summary": {
            "total_respondents": total_respondents,
            "total_columns": total_columns,
            "total_questions": total_questions,
            "total_nulls": total_nulls
        },
        "columns": columns_analysis,
        "insights": insights,
        "global_top_answers": global_top_answers[:5],
        "global_least_answers": global_least_answers[:5],
        "column_names": list(df.columns)
    }

    return json.dumps(result, default=safe_json), 200, {'Content-Type': 'application/json'}


if __name__ == '__main__':
    os.makedirs('uploads', exist_ok=True)
    app.run(debug=True, port=5000)