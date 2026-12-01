import { build } from "esbuild";
import dotenv from "dotenv";
import { createRequire } from "node:module";
import { readFile, mkdir, writeFile } from "node:fs/promises";

dotenv.config();

const require = createRequire(import.meta.url);
const { buildThemes } = require("./scripts/build-themes.js");

export default async function (eleventyConfig) {
	// Use Nunjucks for HTML files
	eleventyConfig.setTemplateFormats(["njk", "html", "md"]);
	eleventyConfig.addExtension("html", { key: "njk" });

	// Sentiment emoji filter for Slack-sourced resources
	eleventyConfig.addFilter("sentimentEmoji", (sentiment) => {
		const map = {
			excited: "🔥",
			useful: "💡",
			question: "❓",
			cautious: "🤔",
			discussion: "💬",
		};
		return map[sentiment] || "💬";
	});

	eleventyConfig.addPassthroughCopy("css/*");
	eleventyConfig.addPassthroughCopy("css/theme-fonts");
	// Eddie 0.60 self-hosts its fonts; the token CSS references ../../core/fonts
	eleventyConfig.addPassthroughCopy({
		"node_modules/@brad-frost-web/eddie-design-tokens/core/fonts": "core/fonts",
	});
	eleventyConfig.addWatchTarget("js/");

	// `npm start` (eleventy --serve) has no Netlify runtime, so the concierge's
	// POST to /.netlify/functions/compose 404'd and every Claude ask fell back to
	// local rules. Mount the same handler the demo server and Netlify use.
	eleventyConfig.setServerOptions({
		middleware: [
			async (req, res, next) => {
				const pathname = (req.url || "").split("?")[0];
				if (pathname !== "/.netlify/functions/compose") return next();
				const send = (status, body) => {
					res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
					res.end(JSON.stringify(body));
				};
				// Local only: never let a remote page spend the API key.
				const host = (req.headers.host || "").split(":")[0];
				if (!["localhost", "127.0.0.1"].includes(host)) return send(403, { error: "Local dev only." });
				if (req.method !== "POST") return send(405, { error: "POST required." });
				const chunks = [];
				let length = 0;
				for await (const chunk of req) {
					length += chunk.length;
					if (length > 8192) return send(413, { error: "Question too large." });
					chunks.push(chunk);
				}
				const controller = new AbortController();
				res.on("close", () => { if (!res.writableEnded) controller.abort(); });
				try {
					const { handler } = await import("./netlify/functions/compose.mjs");
					const result = await handler(
						{ httpMethod: "POST", headers: { host: req.headers.host }, body: Buffer.concat(chunks).toString() },
						{ signal: controller.signal },
					);
					res.writeHead(result.statusCode, result.headers);
					res.end(result.body);
				} catch (error) {
					send(500, { error: error.message });
				}
			},
		],
	});
	eleventyConfig.addPassthroughCopy("images");
	eleventyConfig.addPassthroughCopy("favicon.svg");
	eleventyConfig.addPassthroughCopy("favicon.ico");
	eleventyConfig.addPassthroughCopy("favicon-96x96.png");
	eleventyConfig.addPassthroughCopy("site.webmanifest");
	eleventyConfig.addPassthroughCopy("apple-touch-icon.png");

	// Build JavaScript with esbuild before Eleventy processes
	eleventyConfig.on("eleventy.before", async () => {
		// Extend Eddie's sprite with the requested provider brand asset; never fork components.
		const sprite = await readFile("node_modules/@brad-frost-web/eddie-icons/icons/ed-icons.svg", "utf8");
		const claude = await readFile("images/claude-symbol.svg", "utf8");
		const symbol = claude.replace(/<svg\b/, '<symbol id="claude"').replace(/<\/svg>\s*$/, "</symbol>");
		await mkdir("_site/icons", { recursive: true });
		await writeFile("_site/icons/resources.svg", sprite.replace(/<\/svg>\s*$/, `${symbol}</svg>`));
		// Rescope Eddie's alternate theme tokens for runtime theme switching
		try {
			buildThemes();
		} catch (error) {
			console.error("theme build error:", error);
		}
		try {
			const result = await build({
				entryPoints: ["js/components.js", "js/scripts.js"],
				bundle: true,
				format: "esm",
				target: "es2020",
				outdir: "_site/js",
				write: true,
				external: [],
				platform: "browser",
				minify: true,
				sourcemap: false,
			});
			console.log("JavaScript bundled successfully");
		} catch (error) {
			console.error("esbuild error:", error);
			throw error;
		}
	});
}
