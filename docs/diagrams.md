# Diagram source

The README uses animated GIFs for clients that do not render Mermaid. The underlying logical diagrams are retained here for maintainers.

## Workflow

```mermaid
flowchart TD
    H["Human operator"] --> S["Supervisor · scope, contracts, DAG"]
    S --> C["Coordinator · queue, WIP, ownership"]
    C --> D1["Developer A · worktree"]
    C --> D2["Developer B · worktree"]
    D1 --> E["Handoff · commit SHA + evidence"]
    D2 --> E
    E --> Q["Independent QA"]
    E --> R["Independent review"]
    Q --> G{"Both gates pass on same SHA?"}
    R --> G
    G -->|Yes| P["Accepted for integration / PR"]
    G -->|No| C
    P --> H
    classDef lead fill:#18304a,stroke:#ce9a63,color:#fff
    classDef gate fill:#50351d,stroke:#ce9a63,color:#fff
    classDef worker fill:#172536,stroke:#64748b,color:#fff
    class S,C lead
    class Q,R,G gate
    class D1,D2,E,P worker
```

## Example DAG

```mermaid
flowchart LR
    A["T00 · Contract"] --> B["T01 · Backend"]
    A --> C["T02 · Frontend"]
    B --> D["T03 · Integration"]
    C --> D
```
