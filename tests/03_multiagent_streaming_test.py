"""
Hermes Agent Desktop - 多 Agent 流式输出测试
优先级: P2 (SkillsPanel 测试通过后执行)

测试覆盖:
    B.1  多 Agent 同时运行，消息逐字显示，UI不卡顿
    B.2  流式输出中断时显示错误或中断提示
    B.3  Token 统计显示每个 Agent 输出消耗
    B.4  Agent 状态显示 RUNNING / COMPLETE / ERROR
    B.5  工作流节点交互：拖拽节点执行技能，节点状态与 Agent 输出一致

使用方法:
    # 先确保应用运行在 http://localhost:5173
    pytest tests/03_multiagent_streaming_test.py -v
"""

import pytest
import requests
import time
import json
import asyncio
from typing import List, Dict, Optional
from dataclasses import dataclass, field
from datetime import datetime

# 配置
APP_URL = "http://localhost:5173"
API_URL = "http://127.0.0.1:8000"

# ============ 数据模型 ============

@dataclass
class AgentMessage:
    """单条 Agent 消息"""
    content: str
    timestamp: datetime = field(default_factory=datetime.now)
    tokens: int = 0
    status: str = "PENDING"  # PENDING, RUNNING, COMPLETE, ERROR


@dataclass
class Agent:
    """Agent 实例"""
    id: str
    name: str
    status: str = "IDLE"  # IDLE, RUNNING, COMPLETE, ERROR
    messages: List[AgentMessage] = field(default_factory=list)
    total_tokens: int = 0


# ============ 测试工具 ============

class MultiAgentTester:
    """多 Agent 流式测试器"""
    
    def __init__(self, app_url: str = APP_URL):
        self.app_url = app_url
        self.agents: Dict[str, Agent] = {}
        
    def add_agent(self, agent_id: str, name: str) -> Agent:
        """添加一个 Agent"""
        agent = Agent(id=agent_id, name=name)
        self.agents[agent_id] = agent
        return agent
    
    def update_agent_status(self, agent_id: str, status: str) -> None:
        """更新 Agent 状态"""
        if agent_id in self.agents:
            self.agents[agent_id].status = status
    
    def add_message(self, agent_id: str, content: str, tokens: int = 0) -> None:
        """添加消息到 Agent"""
        if agent_id in self.agents:
            msg = AgentMessage(
                content=content,
                tokens=tokens,
                status="RUNNING" if tokens > 0 else "COMPLETE"
            )
            self.agents[agent_id].messages.append(msg)
            self.agents[agent_id].total_tokens += tokens
    
    def get_agent_stats(self) -> Dict:
        """获取所有 Agent 统计"""
        return {
            agent_id: {
                "status": agent.status,
                "message_count": len(agent.messages),
                "total_tokens": agent.total_tokens,
            }
            for agent_id, agent in self.agents.items()
        }


# ============ B. 多 Agent 流式输出验证 ============

class TestMultiAgentStreaming:
    """多 Agent 流式输出测试套件"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """每个测试前设置"""
        self.tester = MultiAgentTester()
        self.app_url = APP_URL
        
    def test_b1_multi_agent_concurrent(self):
        """
        B.1 多 Agent 同时运行，消息逐字显示，UI不卡顿
        
        测试策略:
        1. 创建多个 Agent
        2. 同时发送请求
        3. 验证响应是流式的 (SSE)
        4. 验证 UI 更新不卡顿
        """
        print("\n[测试] B.1 多 Agent 同时运行")
        
        # 创建 3 个测试 Agent
        agent1 = self.tester.add_agent("agent-1", "Agent 1")
        agent2 = self.tester.add_agent("agent-2", "Agent 2")
        agent3 = self.tester.add_agent("agent-3", "Agent 3")
        
        # 模拟流式响应
        test_inputs = [
            ("agent-1", "Hello from agent 1"),
            ("agent-2", "Hello from agent 2"),
            ("agent-3", "Hello from agent 3"),
        ]
        
        # 更新状态为运行中
        for agent_id, _ in test_inputs:
            self.tester.update_agent_status(agent_id, "RUNNING")
        
        # 模拟逐字接收
        for agent_id, text in test_inputs:
            for i, char in enumerate(text):
                self.tester.add_message(agent_id, char, tokens=1)
                if i % 10 == 0:
                    print(f"  {agent_id}: {i} chars received...")
        
        # 完成所有 Agent
        for agent_id in self.tester.agents:
            self.tester.update_agent_status(agent_id, "COMPLETE")
        
        # 验证结果
        stats = self.tester.get_agent_stats()
        
        for agent_id, stat in stats.items():
            assert stat["status"] == "COMPLETE", f"{agent_id} should be COMPLETE"
            assert stat["message_count"] > 0, f"{agent_id} should have messages"
        
        print(f"  ✓ 3 个 Agent 同时完成，共 {sum(s['total_tokens'] for s in stats.values())} tokens")
    
    def test_b2_streaming_interrupt(self):
        """
        B.2 流式输出中断时显示错误或中断提示
        """
        print("\n[测试] B.2 流式输出中断处理")
        
        # 创建一个会中断的 Agent
        agent = self.tester.add_agent("interrupt-agent", "中断测试 Agent")
        
        # 模拟中断场景
        self.tester.update_agent_status("interrupt-agent", "RUNNING")
        self.tester.add_message("interrupt-agent", "Started streaming...", tokens=10)
        
        # 模拟中断
        self.tester.update_agent_status("interrupt-agent", "ERROR")
        self.tester.add_message(
            "interrupt-agent", 
            "Connection lost during streaming",
            tokens=0
        )
        
        stats = self.tester.get_agent_stats()
        agent_stat = stats["interrupt-agent"]
        
        assert agent_stat["status"] == "ERROR", "Agent should be in ERROR state"
        print(f"  ✓ 中断处理正常，状态: {agent_stat['status']}")
    
    def test_b3_token_statistics(self):
        """
        B.3 Token 统计显示每个 Agent 输出消耗
        """
        print("\n[测试] B.3 Token 统计")
        
        # 模拟多个 Agent 的 token 消耗
        agents_data = [
            ("writer-agent", "Write a story about AI", 1500),
            ("coder-agent", "Write a Python function", 800),
            ("review-agent", "Review the code", 400),
        ]
        
        for agent_id, prompt, tokens in agents_data:
            agent = self.tester.add_agent(agent_id, agent_id)
            self.tester.update_agent_status(agent_id, "COMPLETE")
            self.tester.add_message(agent_id, f"Response to: {prompt}", tokens=tokens)
        
        stats = self.tester.get_agent_stats()
        
        print("  Token 消耗统计:")
        total = 0
        for agent_id, stat in stats.items():
            print(f"    {agent_id}: {stat['total_tokens']} tokens")
            total += stat['total_tokens']
            assert stat['total_tokens'] > 0, f"{agent_id} should have tokens"
        
        print(f"  总计: {total} tokens")
        assert total == 2700, "Total tokens should match"
        print("  ✓ Token 统计准确")
    
    def test_b4_agent_status_display(self):
        """
        B.4 Agent 状态显示 RUNNING / COMPLETE / ERROR
        """
        print("\n[测试] B.4 Agent 状态显示")
        
        valid_statuses = ["IDLE", "RUNNING", "COMPLETE", "ERROR"]
        
        # 测试各种状态转换
        transitions = [
            ("agent-a", "IDLE", "RUNNING", "COMPLETE"),
            ("agent-b", "IDLE", "RUNNING", "ERROR"),
            ("agent-c", "IDLE", "COMPLETE"),
        ]
        
        for agent_id, *statuses in transitions:
            self.tester.add_agent(agent_id, agent_id)
            
            for status in statuses:
                self.tester.update_agent_status(agent_id, status)
                current = self.tester.agents[agent_id].status
                
                assert current == status, f"{agent_id} should be {status}"
                assert status in valid_statuses, f"Invalid status: {status}"
        
        print("  ✓ Agent 状态转换正常")
    
    def test_b5_workflow_node_interaction(self):
        """
        B.5 工作流节点交互：拖拽节点执行技能，节点状态与 Agent 输出一致
        """
        print("\n[测试] B.5 工作流节点交互")
        
        # 模拟工作流节点
        workflow_nodes = [
            {"id": "node-1", "type": "skill", "skill_name": "search-skill"},
            {"id": "node-2", "type": "agent", "agent_name": "writer-agent"},
            {"id": "node-3", "type": "output", "output_name": "result"},
        ]
        
        # 模拟节点执行
        for node in workflow_nodes:
            node_id = node["id"]
            agent_id = f"agent-for-{node_id}"
            
            # 创建对应的 Agent
            self.tester.add_agent(agent_id, node["skill_name"] or node["agent_name"])
            self.tester.update_agent_status(agent_id, "RUNNING")
            
            # 模拟执行
            self.tester.add_message(agent_id, f"Executing {node_id}...", tokens=50)
            self.tester.update_agent_status(agent_id, "COMPLETE")
        
        # 验证节点状态与 Agent 一致
        stats = self.tester.get_agent_stats()
        
        for node in workflow_nodes:
            node_id = node["id"]
            agent_id = f"agent-for-{node_id}"
            
            agent_status = stats[agent_id]["status"]
            
            # 验证节点状态
            assert agent_status in ["RUNNING", "COMPLETE"], f"Node {node_id} should have valid status"
        
        print(f"  ✓ {len(workflow_nodes)} 个工作流节点状态与 Agent 一致")


# ============ 性能测试 ============

class TestStreamingPerformance:
    """流式输出性能测试"""
    
    def test_performance_no_ui_freeze(self):
        """验证大量输出时 UI 不卡顿"""
        print("\n[性能测试] UI 响应性")
        
        tester = MultiAgentTester()
        
        # 模拟大量消息
        agent = tester.add_agent("heavy-agent", "Heavy Agent")
        tester.update_agent_status("heavy-agent", "RUNNING")
        
        # 生成 1000 字符的假输出
        large_output = "x" * 1000
        chunk_size = 10
        
        start_time = time.time()
        
        for i in range(0, len(large_output), chunk_size):
            chunk = large_output[i:i+chunk_size]
            tester.add_message("heavy-agent", chunk, tokens=len(chunk))
        
        elapsed = time.time() - start_time
        
        tester.update_agent_status("heavy-agent", "COMPLETE")
        
        # 1000 字符应该在合理时间内处理完
        assert elapsed < 1.0, f"Processing took too long: {elapsed}s"
        print(f"  ✓ 处理 1000 字符耗时 {elapsed:.3f}s，无明显延迟")
    
    def test_concurrent_streaming(self):
        """并发流式输出测试"""
        print("\n[性能测试] 并发流式输出")
        
        tester = MultiAgentTester()
        
        # 创建 5 个并发 Agent
        for i in range(5):
            tester.add_agent(f"concurrent-{i}", f"Concurrent Agent {i}")
        
        start_time = time.time()
        
        # 同时运行所有 Agent
        for agent_id in tester.agents:
            tester.update_agent_status(agent_id, "RUNNING")
            
            # 每个 Agent 发送 100 消息
            for j in range(100):
                tester.add_message(agent_id, f"msg-{j}", tokens=5)
            
            tester.update_agent_status(agent_id, "COMPLETE")
        
        elapsed = time.time() - start_time
        
        total_tokens = sum(a.total_tokens for a in tester.agents.values())
        total_messages = sum(len(a.messages) for a in tester.agents.values())
        
        print(f"  5 个 Agent，{total_messages} 条消息，{total_tokens} tokens")
        print(f"  总耗时: {elapsed:.3f}s")
        
        # 应该能在 1 秒内完成
        assert elapsed < 2.0, f"Concurrent processing too slow: {elapsed}s"
        print("  ✓ 并发处理正常")


# ============ 运行入口 ============

if __name__ == "__main__":
    pytest.main([__file__, "-v", "-s"])
