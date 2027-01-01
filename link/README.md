# link.iamjerryhu.org

Visitors paste the link of the post they came from and get redirected. Served by a
Cloudflare Worker; not part of the GitHub Pages site.

Manage links in the site's admin dashboard, Sharing tab. Changes apply right away.
They are stored in Firestore (`shareLinks`); post links are turned into ids by
`assets/js/share-key.mjs`.

Redeploy (`npx wrangler deploy` in this folder) only after changing the page or
`share-key.mjs`. If you change how ids are made, saved links must be re-added.

LinkedIn can give one post different IDs, and short links (`reddit.com/r/.../s/...`,
`lnkd.in/...`) match only exactly, so add those variants as extra links.
