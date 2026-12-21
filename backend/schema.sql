-- ShikshaSetu AI schema for Postgres / Supabase.
-- Run once in the Supabase SQL editor. (Local dev on SQLite creates tables automatically.)
-- Mirrors backend/app/models.py. Embeddings are stored as JSON and compared in Python.

create table classes (
  id serial primary key,
  name varchar(50) not null,
  grade int not null
);

create table users (
  id serial primary key,
  name varchar(120) not null,
  username varchar(60) not null unique,
  password_hash varchar(200) not null,
  role varchar(20) not null check (role in ('student','teacher','admin')),
  class_id int references classes(id),
  is_demo boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table teacher_classes (
  teacher_id int not null references users(id) on delete cascade,
  class_id int not null references classes(id) on delete cascade,
  primary key (teacher_id, class_id)
);

create table subjects (
  id serial primary key,
  name varchar(80) not null,
  grade int not null
);

create table chapters (
  id serial primary key,
  subject_id int not null references subjects(id) on delete cascade,
  number int not null,
  title varchar(200) not null
);

create table topics (
  id serial primary key,
  chapter_id int not null references chapters(id) on delete cascade,
  name varchar(200) not null,
  description text not null default ''
);

create table materials (
  id serial primary key,
  chapter_id int not null references chapters(id) on delete cascade,
  title varchar(200) not null,
  file_path varchar(400) not null default '',
  status varchar(20) not null default 'processing' check (status in ('processing','ready','failed')),
  uploaded_by int references users(id),
  created_at timestamptz not null default now()
);

create table material_chunks (
  id serial primary key,
  material_id int not null references materials(id) on delete cascade,
  chapter_id int not null references chapters(id) on delete cascade,
  page int not null default 0,
  content text not null,
  embedding jsonb,
  embed_model varchar(80) not null default ''
);
create index material_chunks_chapter_idx on material_chunks(chapter_id);

create table questions (
  id serial primary key,
  chapter_id int not null references chapters(id) on delete cascade,
  topic_id int not null references topics(id) on delete cascade,
  stem text not null,
  options jsonb not null,
  correct_index int not null check (correct_index between 0 and 3),
  explanation text not null default '',
  difficulty varchar(10) not null default 'medium',
  source varchar(10) not null default 'teacher' check (source in ('ai','teacher')),
  status varchar(10) not null default 'draft' check (status in ('draft','approved')),
  created_by int references users(id),
  variant varchar(40)  -- number generator in app/services/variants.py (new numbers each attempt)
);
create index questions_chapter_idx on questions(chapter_id);
create index questions_topic_idx on questions(topic_id);

create table quizzes (
  id serial primary key,
  chapter_id int not null references chapters(id) on delete cascade,
  title varchar(200) not null,
  kind varchar(10) not null default 'chapter' check (kind in ('chapter','practice','assigned')),
  created_by int references users(id),
  created_at timestamptz not null default now()
);

create table quiz_questions (
  quiz_id int not null references quizzes(id) on delete cascade,
  question_id int not null references questions(id) on delete cascade,
  position int not null default 0,
  primary key (quiz_id, question_id)
);

create table attempts (
  id serial primary key,
  quiz_id int not null references quizzes(id) on delete cascade,
  student_id int not null references users(id) on delete cascade,
  submitted_at timestamptz not null default now(),
  score int not null default 0,
  total int not null default 0
);
create index attempts_student_idx on attempts(student_id);

create table responses (
  id serial primary key,
  attempt_id int not null references attempts(id) on delete cascade,
  question_id int not null references questions(id) on delete cascade,
  topic_id int not null references topics(id) on delete cascade,
  selected_index int,
  is_correct boolean not null
);
create index responses_attempt_idx on responses(attempt_id);
create index responses_topic_idx on responses(topic_id);

-- The exact paper a student gets for one sitting (question order, numbers, option order); scored from this.
create table quiz_papers (
  id serial primary key,
  quiz_id int not null references quizzes(id) on delete cascade,
  student_id int not null references users(id) on delete cascade,
  items jsonb not null,
  attempt_id int references attempts(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index quiz_papers_quiz_idx on quiz_papers(quiz_id);
create index quiz_papers_student_idx on quiz_papers(student_id);
create index quiz_papers_attempt_idx on quiz_papers(attempt_id);

create table tutor_logs (
  id serial primary key,
  student_id int not null references users(id) on delete cascade,
  chapter_id int not null references chapters(id) on delete cascade,
  question text not null,
  answer text not null,
  sources jsonb not null default '[]',
  grounded boolean not null default true,
  helpful boolean,
  created_at timestamptz not null default now()
);

create table interventions (
  id serial primary key,
  teacher_id int references users(id),
  class_id int not null references classes(id) on delete cascade,
  topic_id int not null references topics(id) on delete cascade,
  student_ids jsonb not null default '[]',
  note text not null default '',
  status varchar(12) not null default 'suggested'
    check (status in ('suggested','planned','done','dismissed')),
  created_at timestamptz not null default now(),
  unique (class_id, topic_id)
);

create table assignments (
  id serial primary key,
  class_id int not null references classes(id) on delete cascade,
  quiz_id int not null unique references quizzes(id) on delete cascade,
  title varchar(200) not null,
  instructions text not null default '',
  compulsory boolean not null default true,
  due_at timestamptz,
  created_by int references users(id),
  created_at timestamptz not null default now()
);
create index on assignments (class_id);

-- Access control is enforced in the FastAPI backend (the browser never talks to the DB).
-- Enable RLS with no policies so the Supabase public API cannot read these tables.
alter table users enable row level security;
alter table attempts enable row level security;
alter table responses enable row level security;
alter table tutor_logs enable row level security;
alter table assignments enable row level security;
