// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpCatalogEntry } from '@shared/protocol'

const CATALOG: readonly McpCatalogEntry[] = [
  {
    id: 'github',
    name: 'GitHub',
    verify: 'official',
    featured: true,
    transport: 'http',
    source: 'github.com/github/github-mcp-server',
    secret: 'GITHUB_TOKEN',
    url: 'https://api.githubcopilot.com/mcp/',
    desc: 'Issues, pull requests, code search and file access across your repositories.'
  },
  {
    id: 'sentry',
    name: 'Sentry',
    verify: 'official',
    featured: true,
    transport: 'sse',
    source: 'mcp.sentry.dev',
    secret: 'SENTRY_AUTH_TOKEN',
    url: 'https://mcp.sentry.dev/sse',
    desc: 'Query issues, events and releases from your Sentry organization.'
  },
  {
    id: 'filesystem',
    name: 'Filesystem',
    verify: 'official',
    featured: true,
    transport: 'stdio',
    source: 'github.com/modelcontextprotocol/servers',
    cmd: 'npx',
    args: '-y @modelcontextprotocol/server-filesystem ./',
    desc: 'Read and write files in a directory you choose. No credentials required.'
  },
  {
    id: 'postgres',
    name: 'PostgreSQL',
    verify: 'official',
    featured: true,
    transport: 'stdio',
    source: 'github.com/modelcontextprotocol/servers',
    secret: 'DATABASE_URL',
    cmd: 'npx',
    args: '-y @modelcontextprotocol/server-postgres',
    desc: 'Read-only SQL queries and schema inspection over a Postgres database.'
  },
  {
    id: 'notion',
    name: 'Notion',
    verify: 'official',
    featured: true,
    transport: 'http',
    source: 'developers.notion.com',
    secret: 'NOTION_TOKEN',
    url: 'https://mcp.notion.com/mcp',
    desc: 'Search and read pages and databases from your Notion workspace.'
  },
  {
    id: 'puppeteer',
    name: 'Puppeteer',
    verify: 'community',
    featured: true,
    transport: 'stdio',
    source: 'github.com/community/puppeteer-mcp',
    cmd: 'npx',
    args: '-y puppeteer-mcp-server',
    desc: 'Drive a headless browser — navigate, screenshot and scrape pages.'
  },
  {
    id: 'linear',
    name: 'Linear',
    verify: 'community',
    featured: true,
    transport: 'http',
    source: 'github.com/community/linear-mcp',
    secret: 'LINEAR_API_KEY',
    url: 'https://mcp.linear.app/http',
    desc: 'Create and search issues, projects and cycles in Linear.'
  },
  {
    id: 'slack',
    name: 'Slack',
    verify: 'community',
    featured: true,
    transport: 'stdio',
    source: 'github.com/community/slack-mcp',
    secret: 'SLACK_BOT_TOKEN',
    cmd: 'npx',
    args: '-y slack-mcp-server',
    desc: 'Post messages and read channels in your Slack workspace.'
  },
  {
    id: 'context7',
    name: 'Context7',
    verify: 'community',
    featured: true,
    transport: 'stdio',
    source: 'github.com/upstash/context7',
    cmd: 'npx',
    args: '-y @upstash/context7-mcp',
    desc: 'Up-to-date, version-specific docs and code examples pulled straight into context.'
  },
  {
    id: 'mermaid-chart',
    name: 'Mermaid Chart',
    verify: 'official',
    featured: true,
    transport: 'http',
    source: 'mermaidchart.com',
    secret: 'MERMAID_CHART_API_KEY',
    url: 'https://mcp.mermaidchart.com/mcp',
    desc: 'Create, validate and render diagrams with your Mermaid Chart account.'
  }
]

export function mcpCatalog(query?: string): McpCatalogEntry[] {
  const featured = CATALOG.filter((e) => e.featured)
  const q = query?.trim().toLowerCase()
  if (!q) return [...featured]
  return featured.filter(
    (e) => e.name.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q)
  )
}
