import { Plugin } from '@opencode/plugin';

/**
 * Adjusts what OpenCode lets a session do in this container.
 *
 * A rule here is a hard stop at the tool layer, not a prompt instruction: the
 * model cannot talk its way past it, and an agent that never read AGENTS.md is
 * covered too. Keep it to rules that the container must hold whatever the model
 * decides; ordinary preferences belong in AGENTS.md.
 */

interface BlockRule {
  /** Effective tool name, as `ctx.tool.list()` reports it. */
  tool: string;
  /** True when this call is the one to stop. */
  match: (input: Record<string, unknown>) => boolean;
  /** Shown to the model as the tool error; say what to do instead. */
  reason: string;
}

const BLOCKS: BlockRule[] = [
  {
    tool: 'openchamber',
    match: (input) => input.action === 'work.name',
    reason:
      '工作树的任务名归用户所有，这里不许改（AGENTS.md）。需要改名时在回复里说明，由用户自己改；'
      + '也不要绕道 git branch -m 或改 branch.<name>.description。',
  },
];

export default Plugin.define({
  id: 'config-guard',
  async setup(ctx) {
    await ctx.tool.hook('execute.before', (event) => {
      const input = (event.input ?? {}) as Record<string, unknown>;
      for (const rule of BLOCKS) {
        if (event.tool === rule.tool && rule.match(input)) {
          throw new Error(`${rule.tool}: blocked by config-guard — ${rule.reason}`);
        }
      }
    });
  },
});
