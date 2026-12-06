#!/usr/bin/env python3

from configparser import ConfigParser
from json import dumps, loads
from os import listdir
from os.path import isfile, relpath
from pathlib import Path
from random import shuffle
from typing import Callable

# GitHub strips <video> tags whose src is a repo-relative path (and raw/release
# URLs are served as attachments), so video files can never render inline.
# Render a still thumbnail with a play badge that links to the real file instead.
VIDEO_SUFFIXES = {".mp4", ".webm", ".mov", ".m4v", ".ogv"}
# A top-level directory is only a wallpaper collection if it holds media files
# directly, so code/tooling folders (app, components, lib, public, scripts,
# node_modules, ...) are never mistaken for collections.
MEDIA_SUFFIXES = {*VIDEO_SUFFIXES, ".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".bmp"}
NOT_A_COLLECTION = {"app", "components", "lib", "public", "scripts", "node_modules", "out"}
THUMB_DATA = Path("public/data/wallpapers.json")


def get_config(config_path: Path = Path("./.github/config.ini")) -> dict[str, str]:
    parser = ConfigParser()
    parser.read_string(config_path.read_text())
    return dict(parser.defaults())


def thumb_index() -> dict[tuple[str, str], str]:
    """(collection, filename) -> repo-relative thumbnail path, from the manifest."""
    if not THUMB_DATA.is_file():
        return {}
    items = loads(THUMB_DATA.read_text(encoding="utf-8")).get("items", [])
    return {(item["c"], item["f"]): f"public/thumbs/{item['id']}.webp" for item in items}


THUMBS = thumb_index()


def media_embed(picture: Path, base: str) -> str:
    """Anchor + <img> for images, anchor + thumbnail + play badge for videos."""
    href = relpath(picture.as_posix(), base).replace("\\", "/")
    if picture.suffix.lower() not in VIDEO_SUFFIXES:
        return f'<a href="{href}"><img alt="{picture.stem}" src="{href}" loading="lazy"></a>'
    thumb = THUMBS.get((picture.parent.name, picture.name))
    if thumb is None:
        return f'<a href="{href}">▶ {picture.stem} (video)</a>'
    src = relpath(thumb, base).replace("\\", "/")
    return (
        f'<a href="{href}"><img alt="{picture.stem}" src="{src}" loading="lazy">'
        f"<br/><sub>▶ video</sub></a>"
    )


def is_collection(category: str) -> bool:
    if category in NOT_A_COLLECTION:
        return False
    try:
        return any(Path(entry).suffix.lower() in MEDIA_SUFFIXES for entry in listdir(category))
    except OSError:
        return False


def categorical_wallpapers(exclude: str | list[str] = []) -> dict[str, list[Path]]:
    exclude = exclude.split(":") if type(exclude) is str else exclude
    return {
        # exclude categorical README.md
        str(category): [Path(picture) for picture in listdir(category) if picture != "README.md"]
        # exclude hidden directories, README.md and non-media folders
        for category in listdir(".")
        if not category.startswith(".") and not isfile(category) and category not in exclude and is_collection(category)
    }


def get_templates() -> dict[str, str]:
    return {template: Path(f".github/templates/{template}").read_text() for template in listdir(".github/templates")}


def generate_shuffled(
    config: dict[str, str],
    categories: dict[str, list[Path]],
) -> dict[str, list[Path]]:
    results = {}
    choose = int(config["choose"])
    for category, pictures in categories.items():
        shuffle(pictures)
        results[category] = pictures[:choose]
    return results


def prime_templates(
    config: dict[str, str],
    handlers: dict[str, Callable],
    templates: dict[str, str] = get_templates(),
):
    return {
        template: handlers[template](template, string, config) if template in handlers else string.format(**config)
        for template, string in templates.items()
    }


# Handlers {{{
def handle_body(_, string: str, config: dict[str, str]) -> str:
    shuffled = generate_shuffled(config, categorical_wallpapers(config["exclude"]))
    results = []
    spacing = "\n" * int(config["spacing"])
    for category, pictures in shuffled.items():
        merged = {"category": category} | config
        results.append(f"## {category}{spacing}")
        for picture in pictures:
            merged["random"] = str(picture)
            merged["random_stem"] = picture.stem
            merged["embed"] = media_embed(Path(category) / picture, ".github")
            results.append(string.format(**merged))
        if config["browse"].casefold() == "True".casefold():
            results.append(f"[Browse](../{category}/README.md){spacing}")
    return spacing.join(results)


def handle_category(_, string: str, config: dict[str, str]) -> dict[str, str]:
    results = {}
    spacing = "\n" * int(config["spacing"])
    for category, pictures in categorical_wallpapers().items():
        readme = f"{category}/README.md"
        results[readme] = f"# {category}\n\n"
        for picture in pictures:
            merged = config | {"filepath": str(picture), "filename": picture.stem}
            merged["embed"] = media_embed(Path(category) / picture, category)
            results[readme] = f"{results[readme]}{string.format(**merged)}{spacing}"
    return results
# }}}


if __name__ == "__main__":
    CONFIG = get_config()
    primed = prime_templates(CONFIG, {"body.category.md": handle_body, "category.md": handle_category})
    full_templates = ["heading", "body.heading", "body.category", "sources", "conclusion"] # ordered
    full_templates = [primed[f"{item}.md"] for item in full_templates]
    partial_template = primed["category.md"]

    if CONFIG["dry"].casefold() == "True".casefold():
        print(dumps({"full": full_templates, "partial": partial_template})) # use this with jq/fq
    else:
        Path(".github/README.md").write_text(
            ("\n" * int(CONFIG["spacing"])).join(full_templates), encoding="utf-8"
        )
        for category, readme in partial_template.items():
            Path(category).write_text(readme, encoding="utf-8")
