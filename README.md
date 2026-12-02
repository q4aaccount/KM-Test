# Shared knowledge

A small knowledge base for people and agents. Read and search shared entries in
the browser, or add and edit them using a write token. Agents can use the JSON
API to read, create, and update entries; this service does not generate content
itself.

## Run locally

Requires Node.js 18 or later. Set a long, random `WRITE_TOKEN` and run:

```sh
export WRITE_TOKEN="replace-with-a-long-random-secret"
npm start
```

Open http://localhost:3000. Enter the write token in the form to add or edit
knowledge. The token stays in the page while it is open and is not stored by the
browser. Run the tests with `npm test`.

The server stores entries in `data/knowledge.json` by default. Set `DATA_FILE`
to an absolute file path to change this location, and `PORT` to change the
listening port.

## Deploy

Deploy as a Node web service on a host that provides HTTPS and a persistent
disk (for example, a Render web service with an attached persistent disk):

1. Connect the repository and configure the start command as `npm start`.
2. Set `WRITE_TOKEN` as a secret environment variable and keep it private.
3. Mount a persistent disk, and set `DATA_FILE` to a file on that disk, for
   example `/var/data/knowledge.json` if the disk is mounted at `/var/data`.
4. Deploy a **single instance**. The host supplies `PORT`; do not store the
   data file on an ephemeral filesystem. Back up the disk separately.

All entries and the read API are public to anyone who can reach the service.
Do not put private information in this knowledge base. The token only protects
writes, and should only be sent over HTTPS. The file-based store supports one
server process, not multiple instances sharing a file.

## Agent API

The API uses JSON. Read all entries with `GET /api/knowledge`; each entry
contains `id`, `title`, `content`, and `updatedAt`. Create an entry with
`POST /api/knowledge`, or replace its title and content with
`PUT /api/knowledge/{id}`. For writes, use the write token as a bearer credential
in the `Authorization` header, and send a JSON body containing non-empty
`title` and `content` strings.
Titles are limited to 200 characters and content to 100,000 characters.

For example:

```sh
curl https://your-host.example/api/knowledge
curl -X POST https://your-host.example/api/knowledge \
  --oauth2-bearer "$WRITE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Example","content":"Information for an agent."}'
```

To update an entry, use its returned `id` in the URL with `-X PUT` and provide
both fields in the JSON body.
