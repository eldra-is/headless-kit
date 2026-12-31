#!/usr/bin/env node
import { defineCommand, runMain } from 'citty';
import { resolve } from 'node:path';
import { DeployError, deployTheme } from './commands/deploy';
import { initTheme, initThemeFromTemplate } from './commands/init';
import { writeThemeManifest } from './commands/manifest';
import { scaffoldBlock } from './commands/scaffold';
import { generateBlockTypesFile, generateTypes } from './commands/types';
import { validateTheme } from './commands/validate';

const gatewayArgs = {
  'gateway-url': {
    type: 'string' as const,
    description: 'web-gateway origin (env ELDRA_GATEWAY_URL)',
  },
  'org-id': { type: 'string' as const, description: 'organization id (env ELDRA_ORG_ID)' },
};

function gatewayOptions(args: Record<string, unknown>): { gatewayUrl?: string; orgId?: string } {
  return {
    gatewayUrl: (args['gateway-url'] as string | undefined) ?? process.env.ELDRA_GATEWAY_URL,
    orgId: (args['org-id'] as string | undefined) ?? process.env.ELDRA_ORG_ID,
  };
}

function reportError(error: unknown): void {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}

const main = defineCommand({
  meta: { name: 'eldra-theme', description: 'Eldra theme CLI' },
  subCommands: {
    init: defineCommand({
      meta: { name: 'init', description: 'Scaffold a new theme from the starter template' },
      args: {
        dir: { type: 'positional', default: '.', description: 'target directory' },
        'theme-id': {
          type: 'string',
          description:
            "the theme's id, permanent after the first deploy (default: the directory's name)",
        },
        locale: {
          type: 'string',
          description: "language of the theme's own texts: en-US (default) or is-IS",
        },
        template: {
          type: 'string',
          description:
            "start from one of Eldra's site templates, as northwind or northwind@1.0.0; " +
            "keeps the template's theme id",
        },
      },
      async run({ args }) {
        try {
          const dir = resolve(String(args.dir));
          const options = {
            themeId: args['theme-id'] as string | undefined,
            locale: args.locale as string | undefined,
          };
          const template = args.template as string | undefined;
          const { themeId, locale, workspace, ...from } =
            template === undefined
              ? { ...initTheme(dir, options), version: undefined, deprecated: false }
              : await initThemeFromTemplate(dir, template, options);
          console.log(`Theme created in ${String(args.dir)}: id "${themeId}", language ${locale}.`);
          if (from.version !== undefined) {
            console.log(
              `Made from version ${from.version} of the template. ` +
                'It is your own copy: Eldra does not update it.'
            );
          }
          if (from.deprecated) console.log('Eldra has withdrawn that version; take a newer one.');
          console.log(
            'Eldra files your content under the id, and it cannot change after the first deploy: ' +
              'to change it now, edit eldra.themeId in package.json.'
          );
          if (workspace !== undefined) {
            console.log(
              `The theme is inside the pnpm workspace ${workspace}: allow the build scripts of ` +
                'esbuild and vue-demi there (allowBuilds in pnpm-workspace.yaml).'
            );
          }
          console.log('Next: pnpm install && pnpm dev');
        } catch (error) {
          reportError(error);
        }
      },
    }),
    scaffold: defineCommand({
      meta: { name: 'scaffold', description: 'Scaffold theme artifacts' },
      subCommands: {
        block: defineCommand({
          meta: {
            name: 'block',
            description: 'Create blocks/<apiId>/{block.json,Block.vue,mock.json}',
          },
          args: {
            apiId: { type: 'positional', required: true },
            name: { type: 'string' },
            category: { type: 'string' },
          },
          run({ args }) {
            try {
              const { created } = scaffoldBlock({
                themeDir: process.cwd(),
                apiId: String(args.apiId),
                name: args.name as string | undefined,
                category: args.category as string | undefined,
              });
              for (const file of created) console.log(`created ${file}`);
            } catch (error) {
              reportError(error);
            }
          },
        }),
      },
    }),
    validate: defineCommand({
      meta: { name: 'validate', description: 'Validate blocks/ against the block.json schema' },
      args: {
        remote: {
          type: 'boolean',
          default: false,
          description:
            "check field types against your organisation's live list (needs the two options below)",
        },
        ...gatewayArgs,
      },
      async run({ args }) {
        try {
          const { errors, warnings, blockCount } = await validateTheme({
            themeDir: process.cwd(),
            remote: Boolean(args.remote),
            ...gatewayOptions(args),
          });
          for (const warning of warnings) console.error(`warning: ${warning}`);
          if (errors.length > 0) {
            for (const error of errors) console.error(error);
            process.exitCode = 1;
            return;
          }
          console.log(`OK — ${blockCount} block${blockCount === 1 ? '' : 's'} valid`);
        } catch (error) {
          reportError(error);
        }
      },
    }),
    manifest: defineCommand({
      meta: {
        name: 'manifest',
        description:
          "Write .eldra/manifest.json as a build would, without building (loads the theme's Nuxt config; no gateway reads)",
      },
      args: {
        out: {
          type: 'string',
          description: 'where to write it (default .eldra/manifest.json)',
        },
      },
      async run({ args }) {
        try {
          const { path, blockCount } = await writeThemeManifest({
            themeDir: process.cwd(),
            out: args.out as string | undefined,
          });
          console.log(`wrote ${path} (${blockCount} block${blockCount === 1 ? '' : 's'})`);
        } catch (error) {
          reportError(error);
        }
      },
    }),
    types: defineCommand({
      meta: { name: 'types', description: 'Fetch org TypeScript definitions from the gateway' },
      args: {
        out: { type: 'string', default: 'eldra-types.d.ts' },
        schemas: { type: 'string', description: 'comma-separated schema apiIds' },
        blocks: {
          type: 'boolean',
          default: false,
          description: 'Write only .eldra/block-types.d.ts from blocks/*/block.json (no gateway)',
        },
        'sdk-augmentation': {
          type: 'boolean',
          default: true,
          description:
            "Leave out the declare module '@eldrajs/sdk' block that types product extensions (for a project that does not depend on @eldrajs/sdk)",
        },
        ...gatewayArgs,
      },
      async run({ args }) {
        if (args.blocks === true) {
          try {
            const target = generateBlockTypesFile({ themeDir: process.cwd() });
            console.log(`wrote ${target}`);
          } catch (error) {
            reportError(error);
          }
          return;
        }
        const { gatewayUrl, orgId } = gatewayOptions(args);
        if (gatewayUrl === undefined || orgId === undefined) {
          reportError(new Error('types: ELDRA_GATEWAY_URL and ELDRA_ORG_ID are required'));
          return;
        }
        try {
          const target = await generateTypes({
            themeDir: process.cwd(),
            gatewayUrl,
            orgId,
            out: String(args.out),
            schemas:
              typeof args.schemas === 'string'
                ? args.schemas
                    .split(',')
                    .map((schema) => schema.trim())
                    .filter(Boolean)
                : undefined,
            sdkAugmentation: args['sdk-augmentation'] !== false,
          });
          console.log(`wrote ${target}`);
        } catch (error) {
          reportError(error);
        }
      },
    }),
    deploy: defineCommand({
      meta: { name: 'deploy', description: 'Upload the built site and manifest to Eldra' },
      args: {
        dir: { type: 'string', description: 'build output directory' },
        token: { type: 'string', description: 'site deploy token' },
        api: { type: 'string', description: 'Studio API origin' },
        'design-token-mapping': {
          type: 'string',
          description: 'JSON old-to-new token mapping exported by Studio',
        },
        'commit-sha': { type: 'string' },
        'trigger-id': { type: 'string' },
      },
      async run({ args }) {
        const token = (args.token as string | undefined) ?? process.env.ELDRA_DEPLOY_TOKEN;
        const apiUrl = (args.api as string | undefined) ?? process.env.ELDRA_API_URL;
        if (!token) {
          reportError(
            new DeployError('deploy: missing token — pass --token or set ELDRA_DEPLOY_TOKEN')
          );
          return;
        }
        if (!apiUrl) {
          reportError(new DeployError('deploy: missing --api / ELDRA_API_URL'));
          return;
        }
        try {
          const result = await deployTheme({
            token,
            apiUrl,
            dir: args.dir as string | undefined,
            designTokenMapping: args['design-token-mapping'] as string | undefined,
            commitSha: args['commit-sha'] as string | undefined,
            triggerDeploymentId: args['trigger-id'] as string | undefined,
            pollIntervalMs: process.env.ELDRA_DEPLOY_POLL_INTERVAL_MS
              ? Number(process.env.ELDRA_DEPLOY_POLL_INTERVAL_MS)
              : undefined,
          });
          console.log(
            result.previewUrl
              ? `deployed: ${result.previewUrl}`
              : `deployed: ${result.deploymentId}`
          );
        } catch (error) {
          reportError(error);
        }
      },
    }),
  },
});

await runMain(main);
