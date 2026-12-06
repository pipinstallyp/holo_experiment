# holo_experiment

An exploration of a holographic interface, kept as small as a scene can be.
This is the simplest sandbox for trying an idea: one slider, a list of blocks, and a single frame loop.

![Count slider and a row of boxes on a dark grid](interface_discovery1/preview.png)

## Control flow

```mermaid
flowchart TD
  setup["1. World setup"] --> register["2. Register blocks"]
  register --> tick["3. tick once"]
  tick --> frame["Each frame: update blocks, then render"]
  frame --> frame
  save["On save: dispose and re-run"] --> setup
```

## Run

```bash
cd interface_discovery1
npm install
npm run dev
```
