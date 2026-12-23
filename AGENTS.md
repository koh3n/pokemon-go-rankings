# Agent instructions

## Changes to main

- Never push directly to `main`. Put every change on a branch and open a pull request into `main`.
- The only exception is the scheduled "Refresh data" workflow, which commits new data straight to `main`.
- Give each pull request a brief description of what the change is.
- After a pull request is merged, switch to `main`, pull, and delete the local branch with `git branch -d`.
