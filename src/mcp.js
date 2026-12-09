import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod/v4';
import { getMovementCatalog, getTraining, queryBodyData, queryOfficialPlan, XunjiError } from './xunji.js';

function toolResult(value) {
  return {
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value
  };
}

function toolError(error) {
  const known = error instanceof XunjiError;
  const payload = {
    error: known ? error.code : 'INTERNAL_ERROR',
    message: known ? error.message : 'The request could not be completed.'
  };
  return {
    isError: true,
    content: [{ type: 'text', text: JSON.stringify(payload) }],
    structuredContent: payload
  };
}

export function createXunjiMcpServer() {
  const server = new McpServer(
    { name: 'xunji-health-mcp', version: '0.5.0' },
    { capabilities: { tools: {} } }
  );

  server.registerTool(
    'xunji_get_training',
    {
      title: 'Get Xunji training',
      description: 'Read Xunji training records for one calendar date. This tool is read-only.',
      inputSchema: {
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Calendar date in YYYY-MM-DD format'),
        include_full_data: z.boolean().optional().default(false).describe(
          'Include incomplete sets, RPE, notes, feelings, side-specific weights and detailed metrics'
        )
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async (args) => {
      try {
        return toolResult(await getTraining(args));
      } catch (error) {
        return toolError(error);
      }
    }
  );

  server.registerTool(
    'xunji_get_movement_catalog',
    {
      title: 'Get Xunji movement catalog',
      description: 'Read the complete Xunji movement catalog, including the standard Chinese name, classification/muscle fields, aliases, all upstream fields, and a stable catalog_id. The current upstream API returns the complete catalog without pagination or filters. This tool is read-only.',
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async () => {
      try {
        return toolResult(await getMovementCatalog());
      } catch (error) {
        return toolError(error);
      }
    }
  );

  server.registerTool(
    'xunji_query_plan',
    {
      title: 'Query Xunji training plan range',
      description: 'List official Xunji plans, or read one plan and its calendar. This tool is read-only.',
      inputSchema: {
        action: z.enum(['list', 'get']).describe('Use list first, then get with a returned plan_ref'),
        plan_ref: z.string().optional().describe('Plan reference returned by list; required for get'),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Optional first date for get'),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Optional last date for get; maximum range is 92 days'),
        include_movements: z.boolean().optional().default(true).describe('Include movement names and target sets for get')
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async (args) => {
      try {
        return toolResult(await queryOfficialPlan(args));
      } catch (error) {
        return toolError(error);
      }
    }
  );

  server.registerTool(
    'xunji_query_body',
    {
      title: 'Query Xunji body measurements',
      description: 'Read body metrics with the user-provided Xunji body key. The key is sent only in the upstream Authorization header; it is never returned or logged. Returns raw dates, units and labels. Omitting types requests every metric. Read-only.',
      inputSchema: {
        api_key: z.string().min(1).describe('Xunji body data key supplied by the user for this read; do not include in logs or outputs'),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Optional first date; supply with end_date'),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Optional last date; supply with start_date'),
        types: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/i)).min(1).optional().describe('Metric identifiers, e.g. weight or bodyfat; omit for all'),
        include_latest: z.boolean().optional().default(true),
        include_records: z.boolean().optional().default(true),
        limit: z.number().int().min(1).max(500).optional().default(500),
        offset: z.number().int().min(0).optional().default(0)
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      }
    },
    async (args) => {
      try {
        return toolResult(await queryBodyData(args));
      } catch (error) {
        return toolError(error);
      }
    }
  );

  return server;
}
