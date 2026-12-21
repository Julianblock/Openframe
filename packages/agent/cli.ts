#!/usr/bin/env node
import { homedir } from 'node:os'
import { join } from 'node:path'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { Store } from '../core/store.js'
import { commands } from './tools.js'
import { models } from '../providers/catalog.js'
const db = new Store(process.env.OPENFRAME_HOME || join(homedir(), '.openframe-studio'))
const args = process.argv.slice(2),
  tools = commands(db)
const aliases: Record<string, string> = {
  'project list': 'list_projects',
  'project create': 'create_project',
  'providers list': 'list_providers',
  'models list': 'list_models',
  'jobs list': 'list_generation_results',
  'jobs status': 'get_generation_status',
  'jobs cancel': 'cancel_generation',
  'costs report': 'get_project_spending',
  'workflow run': 'run_workflow',
  render: 'render_video',
  generate: 'submit_generation',
}
async function main() {
  if (args[0] === 'mcp') {
    const server = new McpServer({ name: 'openframe-studio', version: '0.1.0' })
    for (const [name, t] of tools) {
      if (t.write && !args.includes('--write')) continue
      server.registerTool(
        name,
        { inputSchema: t.schema, annotations: { readOnlyHint: !t.write } },
        async (x) => {
          try {
            return { content: [{ type: 'text', text: JSON.stringify(await t.run(x)) }] }
          } catch {
            return {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: 'Operation failed. Check project, bounds and approvals. External generation requires Studio.',
                },
              ],
            }
          }
        },
      )
    }
    server.registerResource('models', 'openframe://models', {}, (uri) => ({
      contents: [{ uri: String(uri), mimeType: 'application/json', text: JSON.stringify(models) }],
    }))
    await server.connect(new StdioServerTransport())
    return
  }
  const key = args.filter((a) => !a.startsWith('--') && !a.startsWith('{')).join(' ')
  const name = aliases[key] || key,
    t = tools.get(name)
  if (!key || args.includes('--help')) {
    console.log(
      'openframe <tool> [JSON object] [--json] [--dry-run] | mcp serve [--write]\n' +
        [...tools.keys()].join('\n'),
    )
    return
  }
  if (!t) throw Error('Unknown command')
  const input = JSON.parse(args.find((x) => x.startsWith('{')) || '{}')
  t.schema.parse(input)
  const value = args.includes('--dry-run') ? { name, write: t.write, valid: true } : await t.run(input)
  console.log(JSON.stringify(value, null, args.includes('--json') ? 0 : 2))
}
main().catch((e) => {
  console.error(e instanceof SyntaxError || e.name === 'ZodError' ? 'Invalid command input' : e.message)
  process.exitCode = 2
})
