"""
Hermes Agent Desktop - Skills API 后端测试脚本
优先级: P0 (必须先测试)

使用方法:
    python tests/01_skills_api_test.py

测试覆盖:
    A.1  列出技能列表
    A.2  启用/禁用技能
    A.3  GitHub 安装技能
    A.4  运行技能
    A.5  删除技能
    A.6  错误处理
"""

import requests
import time
import json
import sys
import os
from typing import Optional

# Windows 终端 UTF-8 编码修复
if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

# 配置
BASE_URL = "http://127.0.0.1:8000"
TEST_SKILL_NAME = "test-skill-from-api"
TEST_GITHUB_URL = "https://github.com/anthropics/anthropic-cookbook"

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    RESET = '\033[0m'
    BOLD = '\033[1m'

def print_test(name: str, passed: bool, detail: str = ""):
    status = f"{Colors.GREEN}✓ PASS{Colors.RESET}" if passed else f"{Colors.RED}✗ FAIL{Colors.RESET}"
    print(f"  [{status}] {name}")
    if detail:
        print(f"       {detail}")

def test_health() -> bool:
    """测试后端健康检查"""
    print(f"\n{Colors.BLUE}[测试] 健康检查{Colors.RESET}")
    try:
        resp = requests.get(f"{BASE_URL}/api/health", timeout=5)
        passed = resp.status_code == 200 and resp.json().get("status") == "ok"
        print_test("GET /api/health", passed, f"状态码: {resp.status_code}")
        return passed
    except Exception as e:
        print_test("GET /api/health", False, f"连接失败: {e}")
        return False

def test_list_skills() -> bool:
    """测试 A.1: 列出技能列表"""
    print(f"\n{Colors.BLUE}[测试] A.1 列出技能列表{Colors.RESET}")
    try:
        resp = requests.get(f"{BASE_URL}/api/skills", timeout=5)
        passed = resp.status_code == 200 and isinstance(resp.json(), list)
        print_test("GET /api/skills", passed, f"返回 {len(resp.json())} 个技能")
        
        # 检查技能字段
        skills = resp.json()
        if skills:
            sample = skills[0]
            has_name = "name" in sample
            has_enabled = "enabled" in sample
            print_test("  - 字段 name 存在", has_name)
            print_test("  - 字段 enabled 存在", has_enabled)
        
        return passed
    except Exception as e:
        print_test("GET /api/skills", False, f"错误: {e}")
        return False

def test_toggle_skill() -> bool:
    """测试 A.2: 启用/禁用技能"""
    print(f"\n{Colors.BLUE}[测试] A.2 启用/禁用技能{Colors.RESET}")
    
    # 先创建一个测试技能目录
    skills_dir = os.path.join(os.path.dirname(__file__), "../backend/skills")
    os.makedirs(skills_dir, exist_ok=True)
    skill_dir = os.path.join(skills_dir, TEST_SKILL_NAME)
    os.makedirs(skill_dir, exist_ok=True)
    
    # 创建 metadata.json
    meta_file = os.path.join(skill_dir, "metadata.json")
    with open(meta_file, 'w', encoding='utf-8') as f:
        json.dump({"name": TEST_SKILL_NAME, "description": "Test skill", "enabled": False}, f)
    
    try:
        # 测试启用
        resp = requests.post(
            f"{BASE_URL}/api/skills/{TEST_SKILL_NAME}",
            json={"enabled": True},
            timeout=5
        )
        passed_enable = resp.status_code == 200 and resp.json().get("enabled") == True
        print_test(f"POST /api/skills/{TEST_SKILL_NAME} 启用", passed_enable)
        
        # 测试禁用
        resp = requests.post(
            f"{BASE_URL}/api/skills/{TEST_SKILL_NAME}",
            json={"enabled": False},
            timeout=5
        )
        passed_disable = resp.status_code == 200 and resp.json().get("enabled") == False
        print_test(f"POST /api/skills/{TEST_SKILL_NAME} 禁用", passed_disable)
        
        return passed_enable and passed_disable
    except Exception as e:
        print_test("启用/禁用技能", False, f"错误: {e}")
        return False
    finally:
        # 清理测试目录
        import shutil
        if os.path.exists(skill_dir):
            shutil.rmtree(skill_dir)

def test_install_skill() -> bool:
    """测试 A.3: GitHub 安装技能 (dry-run 模式)"""
    print(f"\n{Colors.BLUE}[测试] A.3 GitHub 安装技能{Colors.RESET}")
    print(f"  {Colors.YELLOW}注意: 跳过真实 git clone 以避免耗时过长{Colors.RESET}")
    
    # 检查 URL 参数验证
    try:
        resp = requests.post(
            f"{BASE_URL}/api/skills/install",
            json={},
            timeout=5
        )
        passed = resp.status_code == 400 and "URL is required" in resp.json().get("error", "")
        print_test("POST /api/skills/install (无 URL)", passed, f"状态码: {resp.status_code}")
        return passed
    except Exception as e:
        print_test("POST /api/skills/install", False, f"错误: {e}")
        return False

def test_run_skill() -> bool:
    """测试 A.4: 运行技能 (需要先有技能)"""
    print(f"\n{Colors.BLUE}[测试] A.4 运行技能{Colors.RESET}")
    
    # 先创建一个带 skill.py 的测试技能
    skills_dir = os.path.join(os.path.dirname(__file__), "../backend/skills")
    os.makedirs(skills_dir, exist_ok=True)
    skill_dir = os.path.join(skills_dir, TEST_SKILL_NAME)
    os.makedirs(skill_dir, exist_ok=True)
    
    # 创建 metadata.json
    meta_file = os.path.join(skill_dir, "metadata.json")
    with open(meta_file, 'w', encoding='utf-8') as f:
        json.dump({"name": TEST_SKILL_NAME, "description": "Test skill", "enabled": True}, f)
    
    # 创建 skill.py
    skill_py = os.path.join(skill_dir, "skill.py")
    with open(skill_py, 'w', encoding='utf-8') as f:
        f.write('def run(input_text):\n    return f"Processed: {input_text}"\n')
    
    try:
        resp = requests.post(
            f"{BASE_URL}/api/skills/run",
            json={"skill_name": TEST_SKILL_NAME, "input": "hello world"},
            timeout=10
        )
        passed = resp.status_code == 200 and "output" in resp.json()
        print_test(f"POST /api/skills/run ({TEST_SKILL_NAME})", passed, f"输出: {resp.json().get('output', 'N/A')}")
        return passed
    except Exception as e:
        print_test("POST /api/skills/run", False, f"错误: {e}")
        return False
    finally:
        import shutil
        if os.path.exists(skill_dir):
            shutil.rmtree(skill_dir)

def test_delete_skill() -> bool:
    """测试 A.5: 删除技能"""
    print(f"\n{Colors.BLUE}[测试] A.5 删除技能{Colors.RESET}")
    
    # 先创建一个测试技能
    skills_dir = os.path.join(os.path.dirname(__file__), "../backend/skills")
    os.makedirs(skills_dir, exist_ok=True)
    skill_dir = os.path.join(skills_dir, TEST_SKILL_NAME)
    os.makedirs(skill_dir, exist_ok=True)
    
    try:
        # 测试删除不存在的技能
        resp = requests.delete(f"{BASE_URL}/api/skills/nonexistent-skill-xyz", timeout=5)
        passed_not_found = resp.status_code == 404
        print_test("DELETE /api/skills/nonexistent (404)", passed_not_found)
        
        # 测试删除存在的技能
        resp = requests.delete(f"{BASE_URL}/api/skills/{TEST_SKILL_NAME}", timeout=5)
        passed = resp.status_code == 200 and resp.json().get("status") == "deleted"
        print_test(f"DELETE /api/skills/{TEST_SKILL_NAME}", passed)
        
        return passed_not_found and passed
    except Exception as e:
        print_test("DELETE /api/skills", False, f"错误: {e}")
        return False
    finally:
        import shutil
        if os.path.exists(skill_dir):
            shutil.rmtree(skill_dir)

def test_error_handling() -> bool:
    """测试 A.6: 错误处理"""
    print(f"\n{Colors.BLUE}[测试] A.6 错误处理{Colors.RESET}")
    all_passed = True
    
    tests = [
        ("GET /api/skills (正常)", f"{BASE_URL}/api/skills", "get", None, 200),
        ("POST /api/skills/install (无参数)", f"{BASE_URL}/api/skills/install", "post", {}, 400),
        ("DELETE /api/skills/不存在", f"{BASE_URL}/api/skills/not-exist-12345", "delete", None, 404),
        ("POST /api/skills/run (无 skill_name)", f"{BASE_URL}/api/skills/run", "post", {"input": "test"}, 400),
    ]
    
    for name, url, method, data, expected_status in tests:
        try:
            if method == "get":
                resp = requests.get(url, timeout=5)
            elif method == "post":
                resp = requests.post(url, json=data, timeout=5)
            elif method == "delete":
                resp = requests.delete(url, timeout=5)
            
            passed = resp.status_code == expected_status
            print_test(name, passed, f"期望 {expected_status}, 实际 {resp.status_code}")
            all_passed = all_passed and passed
        except Exception as e:
            print_test(name, False, f"请求错误: {e}")
            all_passed = False
    
    return all_passed

def main():
    print(f"\n{Colors.BOLD}{'='*60}")
    print(f"  Hermes Agent Desktop - Skills API 测试套件")
    print(f"{'='*60}{Colors.RESET}")
    print(f"\n目标: {BASE_URL}")
    print(f"时间: {time.strftime('%Y-%m-%d %H:%M:%S')}")
    
    results = {}
    results["健康检查"] = test_health()
    results["列出技能"] = test_list_skills()
    results["启用/禁用"] = test_toggle_skill()
    results["安装技能"] = test_install_skill()
    results["运行技能"] = test_run_skill()
    results["删除技能"] = test_delete_skill()
    results["错误处理"] = test_error_handling()
    
    print(f"\n{Colors.BOLD}{'='*60}")
    print(f"  测试结果汇总")
    print(f"{'='*60}{Colors.RESET}")
    
    passed = sum(1 for v in results.values() if v)
    total = len(results)
    
    for name, result in results.items():
        status = f"{Colors.GREEN}✓{Colors.RESET}" if result else f"{Colors.RED}✗{Colors.RESET}"
        print(f"  {status} {name}")
    
    print(f"\n{Colors.BOLD}通过: {passed}/{total}{Colors.RESET}")
    
    if passed == total:
        print(f"\n{Colors.GREEN}{Colors.BOLD}🎉 所有测试通过!{Colors.RESET}")
        return 0
    else:
        print(f"\n{Colors.RED}{Colors.BOLD}⚠️  有 {total - passed} 项测试失败{Colors.RESET}")
        return 1

if __name__ == "__main__":
    sys.exit(main())
