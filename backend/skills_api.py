from flask import Flask, jsonify, request
import os
import json
import subprocess

app = Flask(__name__)

SKILLS_DIR = './skills'

# 确保 skills 目录存在
if not os.path.exists(SKILLS_DIR):
    os.makedirs(SKILLS_DIR)

# 获取技能列表
@app.route('/api/skills', methods=['GET'])
def list_skills():
    skills = []
    if not os.path.exists(SKILLS_DIR):
        return jsonify(skills)
    
    for d in os.listdir(SKILLS_DIR):
        skill_path = os.path.join(SKILLS_DIR, d)
        if os.path.isdir(skill_path):
            meta_file = os.path.join(skill_path, 'metadata.json')
            if os.path.exists(meta_file):
                with open(meta_file, 'r', encoding='utf-8') as f:
                    skills.append(json.load(f))
            else:
                skills.append({"name": d, "description": "", "enabled": False})
    return jsonify(skills)

# 启用/禁用技能
@app.route('/api/skills/<skill_name>', methods=['POST'])
def toggle_skill(skill_name):
    data = request.json
    enabled = data.get('enabled', False)
    meta_file = os.path.join(SKILLS_DIR, skill_name, 'metadata.json')
    
    # 确保技能目录存在
    skill_dir = os.path.join(SKILLS_DIR, skill_name)
    if not os.path.exists(skill_dir):
        return jsonify({"error": "Skill not found"}), 404
    
    with open(meta_file, 'w', encoding='utf-8') as f:
        json.dump({"name": skill_name, "enabled": enabled}, f)
    return jsonify({"status": "ok", "enabled": enabled})

# GitHub 安装技能
@app.route('/api/skills/install', methods=['POST'])
def install_skill():
    data = request.json
    url = data.get('url')
    
    if not url:
        return jsonify({"error": "URL is required"}), 400
    
    # 从 URL 提取仓库名
    # https://github.com/user/repo -> repo
    repo_name = url.rstrip('/').split('/')[-1].replace('.git', '')
    path = os.path.join(SKILLS_DIR, repo_name)
    
    if os.path.exists(path):
        return jsonify({"error": "Skill already exists", "skill": repo_name}), 400
    
    try:
        # 使用 git clone
        result = subprocess.run(
            ['git', 'clone', url, path],
            capture_output=True,
            text=True
        )
        
        if result.returncode != 0:
            return jsonify({"error": "Git clone failed", "detail": result.stderr}), 500
        
        # 自动生成 metadata.json
        meta_file = os.path.join(path, 'metadata.json')
        with open(meta_file, 'w', encoding='utf-8') as f:
            json.dump({
                "name": repo_name,
                "description": "Installed from GitHub",
                "enabled": False,
                "source": url
            }, f)
        
        return jsonify({"status": "installed", "skill": repo_name})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 删除技能
@app.route('/api/skills/<skill_name>', methods=['DELETE'])
def delete_skill(skill_name):
    import shutil
    skill_dir = os.path.join(SKILLS_DIR, skill_name)
    
    if not os.path.exists(skill_dir):
        return jsonify({"error": "Skill not found"}), 404
    
    try:
        shutil.rmtree(skill_dir)
        return jsonify({"status": "deleted", "skill": skill_name})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# 执行技能接口
@app.route('/api/skills/run', methods=['POST'])
def run_skill():
    data = request.json
    skill_name = data.get('skill_name')
    input_text = data.get('input', '')
    
    if not skill_name:
        return jsonify({"error": "skill_name is required"}), 400
    
    # 动态导入并执行技能模块
    skill_path = os.path.join(SKILLS_DIR, skill_name, 'skill.py')
    
    if os.path.exists(skill_path):
        try:
            import importlib.util
            spec = importlib.util.spec_from_file_location(skill_name, skill_path)
            skill_module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(skill_module)
            
            # 调用 run 函数（如果存在）
            if hasattr(skill_module, 'run'):
                output = skill_module.run(input_text)
                return jsonify({"output": output})
            else:
                return jsonify({"error": "skill.py has no run() function"}), 400
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    else:
        return jsonify({"error": "Skill not found"}), 404

# 健康检查
@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({"status": "ok"})

if __name__ == '__main__':
    app.run(port=8000, debug=True)