# 46亿分之一 · 1 in 4.6 Billion

版本 14.2.0。解压后打开 `index.html`，并将解压出的文件保存在同一目录。网页试玩时，请用同一网址和浏览器继续进度。

Unzip the archive and open `index.html`. Keep the extracted files together. The game is available in Simplified Chinese and English. The English localization combines authored prose, local machine translation, and editorial review.

本作由项目创作者构思，开发过程中使用了 Gemini 和 Codex 辅助。大厅两幅路线插画在开发阶段使用 OpenAI 图像生成工具制作，随包离线显示。游玩时无需连接生成式 AI 服务。试玩统计默认关闭，开启后保存在本机。

The project's creator conceived the game and used Gemini and Codex to assist with development. The two lobby illustrations were made with OpenAI image generation during production and ship with the game. Play requires no generative AI service. Optional playtest counters are off by default and stored locally.

- Tailwind CSS 3.4.17 is used to compile the local stylesheet. Its MIT notice is included in this package.
- The English draft used OPUS-MT Chinese–English from Helsinki-NLP (CC BY 4.0). The game includes edited text. Model files are a separate development dependency and are omitted here.
- In-game creature animation, battle scenes and ending posters are drawn by the game. Music and sound effects are synthesized locally. Text and emoji use the device’s fonts.
- The game stores progress in this browser. The top-left title returns to the lobby. From there, the current save can be resumed or exported.

[Helsinki-NLP model card](https://huggingface.co/Helsinki-NLP/opus-mt-zh-en) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
