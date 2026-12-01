# AI assistants (MCP)

Eldra has an MCP server, so an AI assistant such as Claude can work in your shop for you. It
creates content types and draft entries, adds blocks to pages, edits products and reads
deployments, through the same rules as Studio.

The assistant always acts as the person who signed in. It can do only what that person's role
allows in Studio, and less if the organisation's owner says so.

## Why developers use it

- **Seed a new theme.** Ask it to create the content types your blocks need, and a few draft
  entries to build against.
- **Build pages fast.** "Add a hero, a product grid and an FAQ to the front page" adds the blocks
  as drafts, ready to fill in.
- **Look things up.** Check a site's recent deployments, its theme texts and design tokens, or one
  product, without clicking through Studio.
- **Move data in.** Import a product CSV with a dry run first, or upload images from a link.

## Get access

1. **The MCP feature must be on** for your organisation. Eldra turns it on; ask us.
2. In Studio, go to **Settings → AI assistant**. Copy the **Connector URL**. It looks like this:

   ```
   https://mcp.eldra.app/<your-organisation>/mcp
   ```

   Each organisation has its own URL. A connector only reaches the organisation in its URL, and
   only if you are a member there.

3. Connect your assistant (below). It opens Eldra's sign-in. Sign in with your own Studio account.
   A one-time code is always required.

## Connect Claude Code

```bash
claude mcp add --transport http eldra https://mcp.eldra.app/<your-organisation>/mcp
```

Then type `/mcp` in Claude Code and choose **eldra** to sign in.

## Connect claude.ai

In claude.ai, open **Settings → Connectors**, add a custom connector and paste the Connector URL.
Claude asks you to sign in the first time you use it.

Other assistants that support remote MCP servers with sign-in may work too. Claude Code and
claude.ai are the ones we test.

## What it may do

An organisation administrator decides in **Settings → AI assistant**. Each switch turns a group of
tools on or off. A switch never gives anyone more than their Studio role already allows.

| Area                                            | Default | What it covers                                                            |
| ----------------------------------------------- | ------- | ------------------------------------------------------------------------- |
| Content, media and languages                    | on      | Content types, draft entries, email templates, uploads, languages         |
| Catalog                                         | on      | Products, categories, brands, collections, CSV import, combining products |
| Pages and site look                             | on      | Pages and their blocks, site icons, theme texts, design tokens            |
| Forms, form inbox, redirects, SEO, site profile | off     | One switch each. These reach the live site                                |
| Publish and unpublish                           | off     | Publishing and unpublishing entries and pages                             |
| Activate                                        | off     | Making products, categories, brands and collections live                  |
| Prices, stock, VAT                              | off     | One switch each. Business-critical, at the organisation's own risk        |
| Delete                                          | off     | Deleting entries, media, products and more. Never anything live or in use |
| Reports                                         | off     | Reading the organisation's reports                                        |

Reading is always allowed, except reports. The defaults mean an assistant prepares drafts, and a
person reviews and publishes them.

::: tip Ask the assistant
If a tool seems missing, ask: "Which of your permissions are switched off?" It can list every
switch, what it covers and whether it is on.
:::

## What it never does

- Create, archive or delete a site.
- Touch deploy tokens, rebuild triggers or deployments, or start a build.
- Set costs, discounts or sales channels on a single product.
- Delete anything that is live, published or still in use.
- Erase form submissions or subscribers. That stays a person's job in Studio.

## Good to know

- **Changes to the look are settings, not builds.** Theme texts, design tokens and icons show in
  the preview at once, and on the live site after the next build.
- **Several websites?** The site tools ask which site you mean when your organisation has more
  than one.
- **Uploading a file from your computer** needs an assistant that can run commands, such as
  Claude Code. Links and images on the web work from any assistant.
- **Treat what it reads with care.** An assistant can be misled by text in the content it reads.
  Keep the live switches off unless a person reviews what it does.
