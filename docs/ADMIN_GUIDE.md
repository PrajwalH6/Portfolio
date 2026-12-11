# Admin guide

1. Open `/admin/login` and sign in with the configured administrator email and password.
2. Upload profile photos, project screenshots, awards, certificates, or a résumé in **Media**. Select these files from the related form.
3. Open a section, add or edit fields, and select **Save draft**. Assign numerical display order, with lower numbers first. Use **Settings** to hide sections or reorder them. Enable phone or location explicitly before publication.
4. In **Dashboard**, preview saved drafts. Choose records in a section and use **Publish selected**. The local public portfolio updates automatically after publication. The hosted dashboard records publication in GitHub and lets the deployment workflow update the site.
5. Check **Deployments** for the matching production run and confirm the public URL after a successful run.

Discarding a draft preserves the former published record. To remove a published record with a draft, discard the draft and then choose **Remove**. Referenced files must be detached from every record before deletion. A published file can be replaced by assigning and publishing a new draft upload. Existing Git commits may retain deleted files.

To restore a prior publication, choose **Restore** under **Deployments** and verify the local site or wait for the new production run on the hosted site. Retry a rejected draft or publish request after reloading the current head. Use GitHub Actions to rerun failed production jobs.
