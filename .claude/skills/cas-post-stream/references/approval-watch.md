# Approval watcher

Run 1 ends with Jenny's approval tasks open in Notion, and Notion tells nobody
when she finishes. So the last thing run 1 does is start an hourly scheduled
task that reads those tasks and pushes Sam a notification whenever one changes
(Sam, 2026-10-16). Run 2 has two tracks that never wait for each other (the
Shorts, and the long-form), so each notification says which track it unlocks.
Once everything is approved, the watcher writes Jenny's approved copy back
into `PACKAGING.md` locally and on Drive (Sam, 2026-10-16), then goes quiet.

It never starts run 2 and never changes Notion, YouTube or `POST-STREAM.json`.
The only files it writes are `approval-watch.json` and, once, `PACKAGING.md`.

## Check now, then seed the state

Query the approval tasks (SQL below) once yourself and tell the operator the
result in chat. Then write `approval-watch.json` in the batch folder with those
statuses, so the watcher's first run doesn't re-announce what the operator was
just told:

```json
{
  "stream": "<YYYY-MM-DD>",
  "watchTask": "cas-approvals-<YYYY-MM-DD>",
  "tasksDataSource": "collection://fccce6e4-abf8-4f09-b978-35acd2c51f61",
  "tasks": {
    "<task number>": {"track": "long-form", "label": "long-form packaging", "status": "<Status now>"},
    "<task number>": {"track": "shorts", "label": "Short 1/<N> <short label>", "status": "<Status now>"}
  },
  "lastChecked": "<now, ISO 8601 with offset>",
  "lastNotified": "<now> (told the operator in chat: <k>/<n> approved)",
  "packagingSynced": null,
  "complete": false
}
```

```sql
SELECT "Task ID", Task, Status FROM "collection://fccce6e4-abf8-4f09-b978-35acd2c51f61"
WHERE "Task ID" IN (<task numbers>) ORDER BY "Task ID"
```

Approved means Status `Done`; ignore the `Is done` checkbox (Jenny doesn't
always tick it).

## Create the scheduled task

`create_scheduled_task` (load it with ToolSearch:
`select:mcp__scheduled-tasks__create_scheduled_task`):

- `taskId`: `cas-approvals-<YYYY-MM-DD>`
- `title`: `Cas <D Mon> stream: watch Jenny's approvals`
- `cronExpression`: `0 * * * *` (every hour, local time)
- `notifyOnCompletion`: `false` (the watcher notifies Sam itself; hourly notes
  into the run 1 session would only be noise)
- `description`: one line naming the task numbers.
- `prompt`: the template below with the paths, task numbers and labels filled
  in. Each run starts with no memory, so the prompt carries everything.

Tell the operator the task was saved in the session's permission mode (Auto on
10-16), and that the app has to be open for it to run (a missed run fires on
the next launch).

An unattended run cannot change scheduled tasks: its attempt to disable itself
is refused. So the watcher marks `"complete": true` in the state file and goes
quiet; run 2 deletes it once every approval task is Done.

### Prompt template

```text
You are the approval watcher for run 1 of the cas-post-stream skill, for Cas's <Ddd D Mon YYYY> stream. Jenny approves each video by setting its Notion approval task's Status to Done. The Shorts and the long-form are separate tracks: approved Shorts can be posted without waiting for the long-form, and the other way round. Your jobs: tell Sam when an approval changes, and once everything is approved, write Jenny's approved copy into PACKAGING.md.

Files:
- State file (read and rewrite): <absolute batch path>\approval-watch.json
- Packaging (write once, see step 6): <absolute batch path>\PACKAGING.md, and its Drive copy <absolute Drive stream folder>\PACKAGING.md
- Run state (read only, never edit): <absolute batch path>\POST-STREAM.json

Steps:
1. Read approval-watch.json. If "complete" is true, end at once with the line "All approved and PACKAGING.md synced; this watcher can be deleted (run 2 does that)." Do not query Notion and do not notify.
2. Query Notion with the notion-query-data-sources tool, SQL mode, data source collection://fccce6e4-abf8-4f09-b978-35acd2c51f61:
   SELECT "Task ID", Task, Status FROM "collection://fccce6e4-abf8-4f09-b978-35acd2c51f61" WHERE "Task ID" IN (<task numbers>) ORDER BY "Task ID"
   Approved means Status = 'Done'. Ignore the "Is done" checkbox. Each task's track ("shorts" or "long-form") is in approval-watch.json.
3. Compare each task's Status with the "status" stored for it in approval-watch.json.
4. If any task changed, send Sam one PushNotification (status "proactive", one line, under 200 characters, no markdown). Lead with what changed, then the count for that track, then what it unlocks:
   - a Short newly approved: "Cas <D Mon>: Jenny approved Short 3/5 <label>. Shorts 3/<N> approved. Say 'Cas post stream: upload <MM-DD> shorts' to post them."
   - the long-form newly approved: "Cas <D Mon>: Jenny approved the long-form. Say 'Cas post stream: upload <MM-DD> long-form' to schedule it."
   - something moved away from Done: "Cas <D Mon>: Short 3/5 <label> went back to Not started. Shorts 2/<N> approved."
   If several changed, put them in one notification. If nothing changed, send no notification.
5. Rewrite approval-watch.json with the new statuses, "lastChecked" set to the current local time (ISO 8601 with offset), and, if you notified, "lastNotified" with the time and the message. Keep the file's other fields as they are and keep it valid JSON.
6. If every task is Done and "packagingSynced" is null:
   a. Fetch each approval task page with notion-fetch. Take the text inside the code blocks under these headings, exactly as written: long-form: Title, Description, Tags, First comment; each Short: Title, Thumbnail (first frame), Description, Tags.
   b. Edit PACKAGING.md: right after its first line (the "# Packaging:" heading), insert a section "## Approved copy (Jenny, Notion, <D Mon YYYY>)" that starts with the sentence "This is the copy Jenny approved on the Notion task pages and what goes on YouTube; where it differs from the draft below, this section wins." Then one "### " subsection per video in drop order (long-form first, "### Long-form (TASK-<n>)", then "### Short <k>/<N>: <label> (TASK-<n>)"), each field as a bold label followed by a ```text code block holding the approved text, and a last line "Changed from the draft: <which fields differ, or nothing>." Compare with the draft's own blocks further down PACKAGING.md for the long-form, and with TITLES-AND-DESCRIPTIONS.txt in the Shorts folder for the Shorts. If an "## Approved copy" section is already there, replace it. Leave the rest of the file exactly as it is.
   c. Copy PACKAGING.md over the Drive copy, then check the two files are byte-identical (cmp). If the copy fails or differs, say so in the final line and leave "packagingSynced" null so the next run tries again.
   d. Set "packagingSynced" to the current local time and "complete" to true in approval-watch.json.
   e. Notify Sam: "Cas <D Mon>: everything approved. PACKAGING.md on Drive now has Jenny's final copy (<changes summary>)."
   f. Try update_scheduled_task (taskId "cas-approvals-<YYYY-MM-DD>", enabled false); if it is refused, that's expected in an unattended run, so just say so in the final line.
7. End with one line of status, for example "Shorts 5/5, long-form waiting (TASK-<n>)".

Never change anything in Notion, YouTube, POST-STREAM.json or any file not named above, and never start run 2 (uploading or scheduling): that needs Sam. If the Notion query fails, say so in the final line and don't touch the state file.
```

## Run 2 and the watcher

Run 2 leaves the watcher running while anything still waits on Jenny: it is
what tells the operator to come back for the other track. Once every approval
task is Done, run 2 checks `packagingSynced` in `approval-watch.json`; if it is
still null (the app was closed, or the sync failed), run 2 does step 6 a to d
itself. Then it deletes the task with `delete_scheduled_task` (taskId
`cas-approvals-<YYYY-MM-DD>`) and notes that in `POST-STREAM.json`.
`list_scheduled_tasks` shows whether one is still around.

First used for the 15 Oct stream: `cas-approvals-2026-10-15`, created
2026-10-16 with all five Shorts already approved and the long-form waiting.
