import os
import tempfile
from flask import Flask, request, jsonify
from flask_cors import CORS
from analyzer import analyze_zip

app = Flask(__name__)
CORS(app)

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {'zip'}


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'service': 'skillproof-ai', 'version': '1.0.0'})


@app.route('/analyze', methods=['POST'])
def analyze():
    if 'file' not in request.files:
        return jsonify({'success': False, 'error': 'No file provided'}), 400

    file = request.files['file']

    if not file.filename or not allowed_file(file.filename):
        return jsonify({'success': False, 'error': 'Only ZIP files are allowed'}), 400

    # Write to temp file
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix='.zip', delete=False) as tmp:
            file.save(tmp.name)
            tmp_path = tmp.name

        # Check file size AFTER saving
        file_size = os.path.getsize(tmp_path)
        if file_size > MAX_FILE_SIZE:
            return jsonify({'success': False, 'error': 'File too large. Maximum 10MB allowed.'}), 413

        if file_size == 0:
            return jsonify({'success': False, 'error': 'Empty file uploaded'}), 400

        # Analyze
        result = analyze_zip(tmp_path)

        if 'error' in result and result['error']:
            return jsonify({'success': False, 'error': result['error']}), 422

        return jsonify({
            'success': True,
            'skills': result.get('skills', []),
            'project_score': result.get('project_score', 0),
            'file_count': result.get('file_count', 0),
            'tech_stack': result.get('tech_stack', []),
            'has_readme': result.get('has_readme', False),
            'has_tests': result.get('has_tests', False)
        })

    except Exception as e:
        app.logger.error(f'Analysis error: {str(e)}')
        return jsonify({'success': False, 'error': 'Analysis failed'}), 500

    finally:
        # Always clean up temp file
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    app.run(host='0.0.0.0', port=port, debug=False)
