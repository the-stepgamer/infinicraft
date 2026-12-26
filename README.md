# Infinicraft
An element-combining browser game. Start with water, fire, earth and air. No build step, no dependencies.

## Run
    npm start      # then open http://localhost:8000
    npm test       # checks the recipes

## Publish to GitHub
    git init -b main
    git add . && git commit -m "First version"
    gh repo create infinicraft --public --source=. --push

In the repo, set **Settings → Pages → Source** to **GitHub Actions**, then run the workflow (re-run it if the first try failed).

## Add recipes
Edit `data/recipes.json`: add the emoji to `elements` and `["A","B","Result"]` to `recipes`.

## AI mode (Gemini)
Create a key in [Google AI Studio](https://aistudio.google.com/apikey), open **AI mode** in the game, paste the key and tick **Invent missing recipes**.
The key stays in your browser tab (sessionStorage) and is sent only to Google. API usage may be billed. Never commit a key or hardcode it in the game.
