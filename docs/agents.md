# CLI and local MCP

Build once with `npm ci && npm run build`. The executable is `node dist/packages/agent/cli.js`. Use `--help` for tool names. A JSON object supplies parameters. Default output is pretty JSON, `--json` compacts it, and `--dry-run` checks the input shape only. Exit 0 means the command returned, exit 2 indicates invalid input or a failed operation. Inspect the returned state for generation results.

```sh
node dist/packages/agent/cli.js project list --json
node dist/packages/agent/cli.js project create '{"name":"First cut"}'
node dist/packages/agent/cli.js models list
node dist/packages/agent/cli.js estimate_generation_cost '{"input":{"model":"fal-ai/wan/v2.2-a14b/text-to-video","prompt":"Clouds","refs":[],"scene":"Ridge","frames":81}}'
node dist/packages/agent/cli.js generate '{"project":"PROJECT_UUID","input":{"model":"demo","prompt":"Fixture","refs":[],"scene":"Opening"}}'
node dist/packages/agent/cli.js jobs list '{"project":"PROJECT_UUID"}'
node dist/packages/agent/cli.js costs report '{"project":"PROJECT_UUID"}'
node dist/packages/agent/cli.js render '{"project":"PROJECT_UUID"}'
```

Pass an absolute path to the compiled file when configuring your [MCP stdio client](https://github.com/modelcontextprotocol/typescript-sdk).

```json
{
  "mcpServers": {
    "openframe": {
      "command": "node",
      "args": ["/absolute/path/OpenFrame-Studio/dist/packages/agent/cli.js", "mcp", "serve"]
    }
  }
}
```

The default service has 16 read-only tools and the `openframe://models` resource. Read access includes private scripts, prompts, profiles and asset metadata for every project in the selected data root. Do not connect confidential work to an untrusted agent. For isolation, set OPENFRAME_HOME to a dedicated absolute directory for both processes.

Append `--write` to the args array only for a trusted client. This authorizes the full set of 29 tools including project edits, timeline replacement with revision checks, loopback-free demo generation, queued cancellation and rendering. There is no per-tool confirmation in that mode. Real provider jobs are desktop-only. A workflow call runs one local step at the supplied zero-based index and step. Approval and render nodes signal the need for human action.

Put files for agent import directly under OPENFRAME_HOME/Inbox, creating it first. Exports get fresh UUID filenames under Exports. The default root is ~/.openframe-studio. Reopen projects after external edits. Run `npm run test:mcp` for a real client/server exchange in a fresh local directory.
