import type { Plugin } from "@opencode-ai/plugin"

import { discoverAllSkills } from "./loader.js"
import { mergeSkills, skillsToCommands } from "./merger.js"

/**
 * OpenCode Skill Plugin
 *
 * Discovers SKILL.md files from 4 directories and registers them
 * as slash commands in OpenCode:
 *
 *   ~/.claude/skills/          (user scope, priority 1)
 *   ~/.config/opencode/skills/ (opencode global, priority 2)
 *   .claude/skills/            (project scope, priority 3)
 *   .opencode/skills/          (opencode project, priority 4)
 *
 * Higher priority scopes override lower ones when skill names collide.
 */
const SkillPlugin: Plugin = async (ctx) => {
  return {
    config: async (config) => {
      const allSkills = await discoverAllSkills(ctx.directory)
      const merged = mergeSkills(allSkills)
      const commands = skillsToCommands(merged)

      const existingCommands = (config.command ?? {}) as Record<string, Record<string, unknown>>
      config.command = {
        ...existingCommands,
        ...commands,
      } as typeof config.command
    },
  }
}

export default SkillPlugin
