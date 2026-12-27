/**
 * Skill 与 MCP 插件权限校验及组合执行引擎
 * 确保每个 Skill 只能调用其显式绑定的插件、工具白名单及已授予的权限范围。
 */
class SkillRunner {
  constructor({ mcpHost }) {
    this.mcpHost = mcpHost;
  }

  /**
   * 校验 Skill 是否有权调用指定插件的指定工具
   */
  verifyPermission(skill, plugin, toolName) {
    if (!skill) {
      return { allowed: false, reason: '未找到指定 Skill' };
    }
    if (!plugin) {
      return { allowed: false, reason: '未找到绑定的 MCP 插件' };
    }
    if (!plugin.enabled) {
      return { allowed: false, reason: `插件「${plugin.name}」当前未启用` };
    }

    const binding = (skill.boundPlugins || []).find((b) => b.pluginId === plugin.id);
    if (!binding) {
      return {
        allowed: false,
        reason: `Skill「${skill.name}」未绑定插件「${plugin.name}」，禁止越权调用`,
      };
    }

    const allowedTools = binding.allowedTools || [];
    if (!allowedTools.includes(toolName)) {
      return {
        allowed: false,
        reason: `工具「${toolName}」不在 Skill「${skill.name}」的授权白名单中`,
      };
    }

    const grantedPermissions = new Set(plugin.permissions || []);
    const missingPerms = (binding.requiredPermissions || []).filter(
      (perm) => !grantedPermissions.has(perm)
    );
    if (missingPerms.length > 0) {
      return {
        allowed: false,
        reason: `插件「${plugin.name}」缺少必要权限：${missingPerms.join(', ')}`,
      };
    }

    return { allowed: true, binding };
  }

  /**
   * 执行 Skill：校验权限 -> 依次调用绑定的 MCP 工具 -> 渲染 Prompt 模板
   * @param {{ skill: object, plugins: object[], toolCalls: Array<{pluginId: string, toolName: string, args: object}>, userInput?: string }} params
   */
  async executeSkill({ skill, plugins, toolCalls = [], userInput = '' }) {
    const pluginMap = new Map(plugins.map((p) => [p.id, p]));
    const auditLog = [];
    const contextChunks = [];
    const toolResults = [];

    for (const call of toolCalls) {
      const plugin = pluginMap.get(call.pluginId);
      const check = this.verifyPermission(skill, plugin, call.toolName);
      if (!check.allowed) {
        auditLog.push({
          timestamp: new Date().toISOString(),
          pluginId: call.pluginId,
          toolName: call.toolName,
          status: 'denied',
          reason: check.reason,
        });
        throw new Error(`权限校验未通过：${check.reason}`);
      }

      const result = await this.mcpHost.callTool(plugin, call.toolName, call.args || {});
      const textOutput = (result?.content || [])
        .map((c) => (c.type === 'text' ? c.text : JSON.stringify(c)))
        .join('\n');

      auditLog.push({
        timestamp: new Date().toISOString(),
        pluginId: plugin.id,
        pluginName: plugin.name,
        toolName: call.toolName,
        status: 'allowed',
      });

      toolResults.push({
        pluginId: plugin.id,
        toolName: call.toolName,
        text: textOutput,
      });

      contextChunks.push(
        `### [MCP 插件: ${plugin.name} / 工具: ${call.toolName}]\n${textOutput}`
      );
    }

    const contextText =
      contextChunks.length > 0 ? contextChunks.join('\n\n') : '（本次未附带本地插件上下文）';

    const renderedPrompt = (skill.promptTemplate || '{{context}}\n\n{{userInput}}')
      .replace(/\{\{context\}\}/g, contextText)
      .replace(/\{\{userInput\}\}/g, userInput || '请直接开始分析。');

    return {
      ok: true,
      skillId: skill.id,
      skillName: skill.name,
      defaultProviderId: skill.defaultProviderId || 'chatgpt',
      renderedPrompt,
      toolResults,
      auditLog,
    };
  }
}

module.exports = { SkillRunner };
