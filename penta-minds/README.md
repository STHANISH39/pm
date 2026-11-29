# Penta Minds Student Research Community — Home Page

HTML + CSS + JavaScript (GSAP ScrollTrigger) front end, Python (Flask) API, MySQL database.
Built from `Home_Page_Content.docx` — all 10 sections, in the document's recommended order.

## Run it

```bash
pip install -r requirements.txt

# 1. database (needs a running MySQL 8 / MariaDB 10.6+)
export DB_USER=root DB_PASSWORD=your-password      # Windows: set DB_USER=root
python init_db.py                                  # creates `pentaminds` + tables

# 2. app
python app.py                                      # http://localhost:5000
```
Production: `gunicorn -w 3 app:app` behind nginx/Caddy with HTTPS. Use a dedicated MySQL user
with SELECT/INSERT/UPDATE on `pentaminds` (see `.env.example`).

## What is animated (GSAP + ScrollTrigger)
| Section | Effect |
|---|---|
| Hero | Staggered intro; five-point network draws itself, then rotates as you scroll (labels stay upright) |
| Why We Started | Paragraph lights up word by word (scrub) |
| Opportunities | Cards stack and recede (sticky + scrub) |
| Divisions | Pinned horizontal scroll with progress meter |
| Impact | Count-up numbers (only for verified data) |
| Chapters | Process line fills as you reach each step |
| Join CTA | Parallax background |
| Whole page | Scroll-progress bar, nav hides on scroll down |

Mobile (<= 960px) uses simple reveals instead of pinning. `prefers-reduced-motion` turns the scroll animation off.

## No fake data
The document says not to publish invented statistics, events, chapters or testimonials, so the database ships **empty**.
Until you add real rows the site shows: "Our community journey is just beginning", an empty chapter message,
a clearly labelled *sample* event, and a labelled placeholder testimonial.

Add real content with SQL (or any MySQL client):
```sql
UPDATE site_stats SET stat_value = 120, is_verified = 1 WHERE stat_key = 'community_members';
INSERT INTO chapters (institution_name, city, status, is_approved, introduction)
  VALUES ('Example University', 'City', 'active', 1, 'Chapter introduction…');
INSERT INTO events (title, category, description, event_date, event_time, location, organizer, is_published)
  VALUES ('Intro to Research Methods', 'Research Workshop', '…', '2027-01-20', '15:00', 'Online', 'Penta Minds', 1);
INSERT INTO testimonials (student_name, institution, division, quote, consent_given, is_approved)
  VALUES ('Name', 'Institution', 'Tech & Web', 'Approved quote', 1, 1);
```
Rules enforced by the API: stats need `is_verified=1`; chapters need `is_approved=1` and `status='active'`
(leadership shows only if `show_leadership=1`); events need `is_published=1`; testimonials need both
`consent_given=1` and `is_approved=1`.

## API
`GET /api/stats | /api/achievements | /api/chapters | /api/events | /api/testimonials | /api/health`
`POST /api/applications` (join form) · `POST /api/events/<id>/register`

Forms have server-side validation, a honeypot field, duplicate-email protection and a basic per-IP rate limit.

## Not included (outside the Home page scope)
Member Portal, President Console and Council Admin Panel (the doc's other 3 zones), email reminders,
and attendance tracking UI. Tables for registrations/attendance are ready for them.
