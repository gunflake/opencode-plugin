import type { Plugin } from "@opencode-ai/plugin"

import { discoverAllSkills } from "./loader.js"
import { discoverAllCommands } from "./command-loader.js"
import { mergeSkills, skillsToCommands, mergeCommands, commandsToRecord } from "./merger.js"

/**
 * OpenCode Skill & Command Plugin
 *
 * Discovers SKILL.md and command .md files from filesystem directories
 * and registers them as slash commands in OpenCode.
 *
 * Skill directories:
 *   ~/.claude/skills/          (user, priority 1)
 *   ~/.config/opencode/skills/ (opencode global, priority 2)
 *   .claude/skills/            (project, priority 3)
 *   .opencode/skills/          (opencode project, priority 4)
 *
 * Command directories:
 *   ~/.claude/commands/         (user, priority 1)
 *   ~/.config/opencode/command/ (opencode global, priority 2)
 *   .claude/commands/           (project, priority 3)
 *   .opencode/command/          (opencode project, priority 4)
 *
 * Higher priority scopes override lower ones when names collide.
 * Commands are loaded first, then skills overlay — so a skill with
 * the same name as a command takes precedence.
 */
const SkillPlugin: Plugin = async (ctx) => {
  return {
    config: async (config) => {
      const [allSkills, allCommands] = await Promise.all([
        discoverAllSkills(ctx.directory),
        discoverAllCommands(ctx.directory),
      ])

      const mergedSkills = mergeSkills(allSkills)
      const mergedCommands = mergeCommands(allCommands)

      const skillEntries = skillsToCommands(mergedSkills)
      const commandEntries = commandsToRecord(mergedCommands)

      const existingCommands = (config.command ?? {}) as Record<string, Record<string, unknown>>

      // Merge order: existing → commands → skills
      // Later entries override earlier ones with the same name.
      config.command = {
        ...existingCommands,
        ...commandEntries,
        ...skillEntries,
      } as typeof config.command
    },
  }
}

export default SkillPlugin
