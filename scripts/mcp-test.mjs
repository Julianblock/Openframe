import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const root = mkdtempSync(join(tmpdir(), 'of-mcp-'))
for (const write of [false, true]) {
  const client = new Client({ name: 'integration', version: '1.0.0' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ['dist/packages/agent/cli.js', 'mcp', 'serve', ...(write ? ['--write'] : [])],
    env: { OPENFRAME_HOME: root, PATH: process.env.PATH },
  })
  await client.connect(transport)
  try {
    const { tools } = await client.listTools()
    assert.equal(
      tools.some((x) => x.name === 'create_project'),
      write,
    )
    assert.equal((await client.listResources()).resources[0].uri, 'openframe://models')
    const call = async (name, args = {}) => {
      const response = await client.callTool({ name, arguments: args })
      assert(!response.isError)
      return JSON.parse(response.content[0].text)
    }
    assert.deepEqual(await call('list_projects'), [])
    if (write) {
      const { id: project } = await call('create_project', { name: 'Music' })
      const job = await call('submit_generation', {
        project,
        input: { model: 'demo', prompt: 'offline', scene: 'Scene 01', refs: [] },
      })
      assert.equal(job.state, 'Completed')
      await call('add_asset_to_timeline', { project, asset: job.asset, start: 0 })
      assert.equal((await call('get_timeline', { project })).clips.length, 1)
    }
    console.log(tools.length, write ? 'opt-in tools' : 'read-only tools')
  } finally {
    await client.close()
  }
}
