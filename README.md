# philipmueller.dev

My personal website: a [Jekyll](https://jekyllrb.com) site, a few standalone web apps, and my CV as a PDF.

| Folder | Content |
| --- | --- |
| `site/` | The Jekyll site. Everything in here is published. |
| `site/_posts/` | Blog posts in Markdown. Create `site/_drafts/` for drafts that only `npm run dev` shows |
| `site/_documents/` | Pages at `/documents/<name>`, such as abstracts |
| `site/_data/` | Content that isn't a post: `about.yml` (About page and CV), `tools.yml` (Tools page), `home.yml`, `site.yml` |
| `site/pages/` | Home, Blog, Tools, About, CV and 404 |
| `site/_includes/` | On top: snippets for posts (`image.html`, `video.html`, ...). `layout/` and `components/`: parts of the pages. `posts/`: figures of a single post |
| `site/_sass/` | Styles: `base/`, `components/`, `pages/`, imported in `site/assets/css/main.scss` |
| `site/_plugins/` | Image filters, and the `/blog/<Tag>/` pages |
| `media/` | Original images and videos. Not published |
| `apps/` | `apps.json` lists the web apps that are served next to the site |
| `cv/` | Private details for the CV, and the generated PDF. Both are ignored by git |
| `notes/` | To-dos, ideas and unfinished texts. Not published |

## Commands

You need Ruby 3.2 with Bundler and Node 22.12 or newer. Run `bundle install` in `site/` once.

| Command | What it does |
| --- | --- |
| `npm run dev` | Serves the site at <http://localhost:4000> and reloads on changes. Includes drafts |
| `npm run media` | Converts new and changed files in `media/`. Needs ImageMagick, avifenc and ffmpeg |
| `npm run media -- --check` | Lists what needs converting, and served files without an original |
| `npm run cv` | Writes `cv/build/cv.pdf`. Needs Chrome or Edge |
| `npm run build` | Builds the site into `site/_site/` |
| `npm run apps` | Builds the web apps and adds them to `site/_site/`. Run it after `build`, which removes them again |

## Write a post

1. Create `site/_posts/YYYY-MM-DD-title.md`. Copy the front matter from another post.
2. Put images and videos into `media/<post>/` and run `npm run media`.
3. Use them by their path in `media/` without the extension: `title_image: 'Oskam/title_image'`, or
   `{% include image.html url="Oskam/photo" description="..." %}`. Only animated AVIFs, GIFs and SVGs keep their
   extension, because they are served as they are.

Pages for new tags are created automatically. Commit both the originals and the converted files in
`site/assets/content_compressed/`.

## Update the CV

The CV and the About page use the same `site/_data/about.yml`. The phone number is only in `cv/private.yml`; copy
`cv/private.example.yml` to create it. Entries in `cv_items` replace a position's description in the CV only. Only `npm run cv` reads that file, so the published site can't contain it.

## Add a web app

Add an entry to `apps/apps.json`. The app is served at `/<name>/`, so its build must use that as its base path.

- `repo`, `ref`, `build`, `output`: the app is cloned and built when the site is deployed.
- `prebuilt`: a finished build in `apps/` is copied. This is for apps without a public repository.
- `aliases`: further paths that serve the same app.
- `mustContain`: the deploy fails if this commit is missing from `ref`. This keeps an older version from going online.

To show it on the Tools page, add it to `site/_data/tools.yml`.

## Deployment

Pushing to `master` runs `.github/workflows/deploy.yml`, which builds the site and the apps and publishes them on
GitHub Pages. It also runs every night, to pick up new versions of the apps, and can be started by hand on the Actions
tab. In the repository settings, Pages must use **GitHub Actions** as its source.
