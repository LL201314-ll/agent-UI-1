import React, { useEffect, useState } from 'react'

interface Skill {
  name: string
  description: string
  enabled: boolean
}

export default function SkillsPanel() {
  const [skills, setSkills] = useState<Skill[]>([])
  const [newSkillURL, setNewSkillURL] = useState('')
  const [loading, setLoading] = useState(false)

  const refreshSkills = async () => {
    try {
      const list: Skill[] = await window.electronAPI.skillsList()
      setSkills(list || [])
    } catch (error) {
      console.error('Failed to load skills:', error)
    }
  }

  useEffect(() => {
    refreshSkills()
  }, [])

  const toggleSkill = async (skill: Skill) => {
    try {
      await window.electronAPI.skillsToggle(skill.name, !skill.enabled)
      refreshSkills()
    } catch (error) {
      console.error('Failed to toggle skill:', error)
    }
  }

  const installSkill = async () => {
    if (!newSkillURL.trim()) return
    setLoading(true)
    try {
      await window.electronAPI.skillsInstall(newSkillURL)
      setNewSkillURL('')
      refreshSkills()
    } catch (error) {
      console.error('Failed to install skill:', error)
    } finally {
      setLoading(false)
    }
  }

  const runSkill = async (skill: Skill) => {
    const input = prompt(`输入参数给 ${skill.name}`)
    if (input !== null) {
      try {
        const result = await window.electronAPI.skillsRun(skill.name, input)
        alert(`输出: ${result.output || result.error}`)
      } catch (error) {
        console.error('Failed to run skill:', error)
      }
    }
  }

  const deleteSkill = async (skill: Skill) => {
    if (confirm(`确定删除技能 ${skill.name} 吗？`)) {
      try {
        await window.electronAPI.skillsDelete(skill.name)
        refreshSkills()
      } catch (error) {
        console.error('Failed to delete skill:', error)
      }
    }
  }

  return (
    <div className="flex flex-col h-full bg-gray-900 text-white p-4">
      <h2 className="text-xl font-bold mb-4 text-cyan-400">技能管理</h2>
      
      {/* Install new skill */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={newSkillURL}
          onChange={(e) => setNewSkillURL(e.target.value)}
          placeholder="GitHub Skill URL"
          className="flex-1 p-2 rounded-l bg-gray-800 border border-gray-700 focus:outline-none focus:border-cyan-500"
        />
        <button
          onClick={installSkill}
          disabled={loading || !newSkillURL.trim()}
          className="px-4 py-2 rounded-r bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? '安装中...' : '安装'}
        </button>
      </div>

      {/* Skills list */}
      <div className="flex-1 overflow-y-auto space-y-2">
        {skills.length === 0 ? (
          <p className="text-gray-500 text-center py-8">暂无技能，请从 GitHub 安装</p>
        ) : (
          skills.map((skill) => (
            <div
              key={skill.name}
              className="p-3 bg-gray-800 rounded-lg border border-gray-700"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-medium text-cyan-300">{skill.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded ${skill.enabled ? 'bg-green-900 text-green-300' : 'bg-gray-700 text-gray-400'}`}>
                  {skill.enabled ? '启用' : '禁用'}
                </span>
              </div>
              <p className="text-sm text-gray-400 mb-2">{skill.description}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => toggleSkill(skill)}
                  className={`px-2 py-1 rounded text-sm ${skill.enabled ? 'bg-gray-600 hover:bg-gray-500' : 'bg-green-600 hover:bg-green-500'}`}
                >
                  {skill.enabled ? '禁用' : '启用'}
                </button>
                <button
                  onClick={() => runSkill(skill)}
                  className="px-2 py-1 rounded text-sm bg-blue-600 hover:bg-blue-500"
                >
                  运行
                </button>
                <button
                  onClick={() => deleteSkill(skill)}
                  className="px-2 py-1 rounded text-sm bg-red-600 hover:bg-red-500"
                >
                  删除
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}