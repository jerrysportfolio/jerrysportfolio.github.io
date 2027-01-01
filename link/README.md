# links.iamjerryhu.org

`link.iamjerryhu.org` serves the same page.

Visitors paste the link of the post they came from and get redirected. Served by a
Cloudflare Worker; not part of the GitHub Pages site.

Entries are a post link or a code word, and either redirect or show a Markdown
page. Anyone who guesses a code word sees its target, so don't put private
things there.

Manage links in the site's admin dashboard, Sharing tab. Changes apply right away.
They are stored in Firestore (`shareLinks`); post links are turned into ids by
`assets/js/share-key.mjs`.

Redeploy (`npx wrangler deploy` in this folder) only after changing the page or
`share-key.mjs`. If you change how ids are made, saved links must be re-added.

Short links (`reddit.com/r/.../s/...`, `lnkd.in/...`) are followed to the real
post by `worker.js`. LinkedIn can give one post different IDs; if one doesn't
match, add it as an extra link.
