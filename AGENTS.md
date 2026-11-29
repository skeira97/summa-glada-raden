<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Store payment confirmation on each monthly expense, not recurring templates, so a new month's bills start unpaid.
- Compute payment summaries and filters with the shared budget helpers; income and zero-value drafts are not bills.
- Optimistically update payment status with rollback on failure, and refetch only the expense list because payment status does not affect budget totals.
