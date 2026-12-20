# Veyra Echo 1.1.0

The redesigned Discord guide includes five interactive examples. Echo now sends owner-only update notices and adds a seventh command, `/update`, with approval buttons for Render deployments.

# Veyra Echo 1.0.0

## Six private Discord commands

- Ask a question with `/echo` or enable code mode for debugging.
- Turn notes into bullets with `/summarize`, polish a draft with `/rewrite` or choose a target language with `/translate`.
- Use `/help` and `/privacy` without contacting Groq.

[Preview the commands](https://lowtidecoder.github.io/Veyra-Echo/) · [Installation guide](https://github.com/lowtidecoder/Veyra-Echo#setup)

AI commands send the supplied input to Groq. All four share a 15-second per-user cooldown and a three-request concurrency limit. Replies are ephemeral. Redeploy the Node 24 worker once to register the commands in your configured guild. Existing credentials still work.
