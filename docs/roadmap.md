# Implementation roadmap
1. Freeze the model and fixture results with automated tests for A1-A5. Run these on each model change.
2. Apply the migration to a disposable Supabase project. Configure OTP and run A6-A7 with two users before using real data.
3. Connect the mobile entry, comparison, simulator and tracking screens. Exercise A8-A9 on mobile and desktop.
4. Configure inference and verify A10 including model outages.
5. Before public launch verify HTTPS, abuse limits, backup restoration, account erasure and logging redaction. Review accessibility and run all acceptance checks. Roll back application builds on regression and restore a tested snapshot before reversing destructive schema changes.
