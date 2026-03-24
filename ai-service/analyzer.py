import os
import zipfile
import tempfile
import shutil
import json
from pathlib import Path


# ─── Language Detection ──────────────────────────────────────────────────────
LANGUAGE_EXTENSIONS = {
    '.js': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript',
    '.ts': 'TypeScript', '.tsx': 'TypeScript',
    '.py': 'Python', '.pyw': 'Python',
    '.java': 'Java', '.kt': 'Kotlin',
    '.cs': 'C#', '.cpp': 'C++', '.c': 'C', '.h': 'C',
    '.go': 'Go', '.rs': 'Rust', '.rb': 'Ruby',
    '.php': 'PHP', '.swift': 'Swift', '.dart': 'Dart',
    '.html': 'HTML', '.htm': 'HTML',
    '.css': 'CSS', '.scss': 'SCSS', '.sass': 'SCSS', '.less': 'CSS',
    '.sql': 'SQL', '.sh': 'Shell', '.bash': 'Shell',
    '.r': 'R', '.m': 'MATLAB', '.scala': 'Scala',
    '.vue': 'Vue.js', '.svelte': 'Svelte',
}

# ─── Framework Detection ─────────────────────────────────────────────────────
SAFE_READ_FILES = {
    'package.json', 'requirements.txt', 'pom.xml', 'build.gradle',
    'composer.json', 'Cargo.toml', 'go.mod', 'Gemfile',
    'pubspec.yaml', 'setup.py', 'pyproject.toml'
}

FRAMEWORK_SIGNATURES = {
    'package.json': {
        'react': ('React', 'framework'), 'react-dom': ('React', 'framework'),
        'next': ('Next.js', 'framework'), 'vue': ('Vue.js', 'framework'),
        '@angular/core': ('Angular', 'framework'), 'express': ('Express.js', 'framework'),
        'nestjs': ('NestJS', 'framework'), 'svelte': ('Svelte', 'framework'),
        'nuxt': ('Nuxt.js', 'framework'), 'gatsby': ('Gatsby', 'framework'),
        'tailwindcss': ('Tailwind CSS', 'framework'), 'bootstrap': ('Bootstrap', 'framework'),
        'socket.io': ('Socket.IO', 'framework'), 'mongoose': ('MongoDB', 'framework'),
        'sequelize': ('SQL ORM', 'framework'), 'prisma': ('Prisma ORM', 'framework'),
        'graphql': ('GraphQL', 'framework'), 'typescript': ('TypeScript', 'language'),
        'electron': ('Electron', 'framework'), 'jest': ('Jest', 'framework'),
    },
    'requirements.txt': {
        'django': ('Django', 'framework'), 'flask': ('Flask', 'framework'),
        'fastapi': ('FastAPI', 'framework'), 'tensorflow': ('TensorFlow', 'framework'),
        'torch': ('PyTorch', 'framework'), 'scikit-learn': ('Scikit-learn', 'framework'),
        'pandas': ('Pandas', 'framework'), 'numpy': ('NumPy', 'framework'),
        'sqlalchemy': ('SQLAlchemy', 'framework'), 'celery': ('Celery', 'framework'),
        'pytest': ('Pytest', 'framework'), 'requests': ('Requests', 'framework'),
        'pydantic': ('Pydantic', 'framework'), 'uvicorn': ('FastAPI', 'framework'),
    },
    'pom.xml': {
        'spring-boot': ('Spring Boot', 'framework'), 'spring': ('Spring', 'framework'),
        'hibernate': ('Hibernate', 'framework'), 'junit': ('JUnit', 'framework'),
        'maven': ('Maven', 'tool'),
    },
    'build.gradle': {
        'springframework': ('Spring Boot', 'framework'), 'android': ('Android SDK', 'framework'),
        'kotlin': ('Kotlin', 'language'),
    },
    'composer.json': {
        'laravel': ('Laravel', 'framework'), 'symfony': ('Symfony', 'framework'),
        'codeigniter': ('CodeIgniter', 'framework'),
    },
    'Cargo.toml': {
        'actix-web': ('Actix Web', 'framework'), 'rocket': ('Rocket', 'framework'),
        'tokio': ('Tokio', 'framework'),
    },
    'go.mod': {
        'gin-gonic': ('Gin', 'framework'), 'gorilla/mux': ('Go Mux', 'framework'),
        'fiber': ('Fiber', 'framework'),
    },
}


def safe_extract_zip(zip_path: str, extract_to: str) -> bool:
    """
    Safely extract ZIP, preventing path traversal attacks.
    Returns True on success.
    """
    try:
        with zipfile.ZipFile(zip_path, 'r') as zf:
            for member in zf.namelist():
                # Prevent path traversal
                member_path = os.path.realpath(os.path.join(extract_to, member))
                if not member_path.startswith(os.path.realpath(extract_to)):
                    raise ValueError(f'Unsafe path in ZIP: {member}')

                # Skip dangerous file types (executables, scripts that could run on extraction)
                ext = os.path.splitext(member)[1].lower()
                dangerous_exts = {'.exe', '.bat', '.cmd', '.com', '.msi', '.dll', '.so', '.dylib'}
                if ext in dangerous_exts:
                    continue  # Skip, don't extract

                zf.extract(member, extract_to)
        return True
    except (zipfile.BadZipFile, ValueError):
        return False


def analyze_directory(extract_path: str) -> dict:
    """
    Walk directory tree and extract all metrics.
    Returns language counts, framework hits, file stats.
    """
    language_counts = {}
    detected_frameworks = {}
    file_count = 0
    max_depth = 0
    has_readme = False
    has_tests = False

    for root, dirs, files in os.walk(extract_path):
        # Skip hidden directories and node_modules
        dirs[:] = [d for d in dirs if not d.startswith('.') and d not in ('node_modules', '__pycache__', '.git', 'venv', '.venv', 'dist', 'build')]

        depth = root.replace(extract_path, '').count(os.sep)
        max_depth = max(max_depth, depth)

        for filename in files:
            file_lower = filename.lower()

            # README detection
            if file_lower.startswith('readme'):
                has_readme = True

            # Test file detection
            if 'test' in file_lower or 'spec' in file_lower:
                has_tests = True

            # Language detection via extension
            ext = Path(filename).suffix.lower()
            if ext in LANGUAGE_EXTENSIONS:
                lang = LANGUAGE_EXTENSIONS[ext]
                language_counts[lang] = language_counts.get(lang, 0) + 1

            # Framework detection via config files
            if filename in SAFE_READ_FILES:
                file_path = os.path.join(root, filename)
                try:
                    with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                        content = f.read().lower()

                    signatures = FRAMEWORK_SIGNATURES.get(filename, {})
                    for keyword, (framework_name, fw_type) in signatures.items():
                        if keyword.lower() in content:
                            key = framework_name
                            if key not in detected_frameworks:
                                detected_frameworks[key] = (framework_name, fw_type)
                except Exception:
                    pass

            file_count += 1

    return {
        'language_counts': language_counts,
        'detected_frameworks': detected_frameworks,
        'file_count': file_count,
        'max_depth': max_depth,
        'has_readme': has_readme,
        'has_tests': has_tests
    }


def compute_project_score(metrics: dict) -> int:
    """
    Compute 0-100 project complexity/quality score.
    """
    score = 0

    file_count = metrics['file_count']
    max_depth = metrics['max_depth']
    num_languages = len(metrics['language_counts'])
    num_frameworks = len(metrics['detected_frameworks'])

    # File volume (max 25 pts)
    if file_count >= 50:
        score += 25
    elif file_count >= 20:
        score += 18
    elif file_count >= 10:
        score += 12
    elif file_count >= 5:
        score += 7
    else:
        score += 3

    # Folder structure depth (max 20 pts)
    if max_depth >= 4:
        score += 20
    elif max_depth >= 3:
        score += 15
    elif max_depth >= 2:
        score += 10
    else:
        score += 5

    # Language diversity (max 15 pts)
    score += min(num_languages * 5, 15)

    # Framework usage (max 20 pts)
    score += min(num_frameworks * 7, 20)

    # README presence (10 pts)
    if metrics['has_readme']:
        score += 10

    # Test files presence (10 pts)
    if metrics['has_tests']:
        score += 10

    return min(score, 100)


def build_skills_output(language_counts: dict, detected_frameworks: dict, total_files: int) -> list:
    """
    Convert raw detection data into ranked skills list.
    """
    skills = []

    total_lang_files = sum(language_counts.values()) or 1

    # Add languages
    for lang, count in sorted(language_counts.items(), key=lambda x: x[1], reverse=True):
        ratio = count / total_lang_files
        confidence = round(min(40 + (ratio * 60), 95))
        skills.append({'name': lang, 'confidence': confidence, 'type': 'language'})

    # Add frameworks (high confidence since actively detected)
    for fw_name, (name, fw_type) in detected_frameworks.items():
        skills.append({'name': name, 'confidence': 85, 'type': fw_type})

    # Deduplicate
    seen = set()
    unique_skills = []
    for s in skills:
        if s['name'] not in seen:
            seen.add(s['name'])
            unique_skills.append(s)

    return unique_skills[:20]  # Cap at 20 skills


def analyze_zip(zip_path: str) -> dict:
    """
    Main analysis function. Returns skills and project_score.
    """
    extract_path = tempfile.mkdtemp(prefix='skillproof_')

    try:
        success = safe_extract_zip(zip_path, extract_path)
        if not success:
            return {'skills': [], 'project_score': 0, 'error': 'Invalid or corrupt ZIP file'}

        metrics = analyze_directory(extract_path)
        project_score = compute_project_score(metrics)
        skills = build_skills_output(
            metrics['language_counts'],
            metrics['detected_frameworks'],
            metrics['file_count']
        )

        return {
            'skills': skills,
            'project_score': project_score,
            'file_count': metrics['file_count'],
            'tech_stack': list(metrics['language_counts'].keys()),
            'has_readme': metrics['has_readme'],
            'has_tests': metrics['has_tests']
        }
    finally:
        # Always clean up extracted files
        if os.path.exists(extract_path):
            shutil.rmtree(extract_path, ignore_errors=True)
