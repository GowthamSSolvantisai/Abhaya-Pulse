--
-- PostgreSQL database dump
--

\restrict FRgSP2YTaQwGMgmDRgLqs6hkyWZog9aemlZJm0ihIt8R6wN6CpgCVauLdOKULoV

-- Dumped from database version 15.17 (Homebrew)
-- Dumped by pg_dump version 15.17 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: AppraisalStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AppraisalStatus" AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED',
    'REVISION_REQUESTED'
);


--
-- Name: CompanyStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."CompanyStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'SUSPENDED'
);


--
-- Name: NotificationType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."NotificationType" AS ENUM (
    'TASK_ASSIGNED',
    'TASK_UPDATED',
    'TASK_COMPLETED',
    'REVIEW_SUBMITTED',
    'APPRAISAL_STATUS',
    'TEAM_UPDATE',
    'SYSTEM'
);


--
-- Name: ReviewPeriod; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ReviewPeriod" AS ENUM (
    'MONTHLY',
    'QUARTERLY',
    'HALF_YEARLY',
    'ANNUAL'
);


--
-- Name: ReviewStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."ReviewStatus" AS ENUM (
    'DRAFT',
    'SUBMITTED',
    'ACKNOWLEDGED'
);


--
-- Name: Role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."Role" AS ENUM (
    'SUPER_ADMIN',
    'ADMIN',
    'MANAGER',
    'ASSOCIATE'
);


--
-- Name: TaskPriority; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TaskPriority" AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH',
    'CRITICAL'
);


--
-- Name: TaskStatus; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."TaskStatus" AS ENUM (
    'PENDING',
    'IN_PROGRESS',
    'COMPLETED',
    'DELAYED',
    'REVIEW'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: activity_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_logs (
    id text NOT NULL,
    action text NOT NULL,
    "entityType" text NOT NULL,
    "entityId" text NOT NULL,
    details jsonb,
    "ipAddress" text,
    "userAgent" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "userId" text,
    "companyId" text
);


--
-- Name: appraisals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appraisals (
    id text NOT NULL,
    "currentSalary" numeric(12,2) NOT NULL,
    "recommendedSalary" numeric(12,2) NOT NULL,
    "hikePercentage" numeric(5,2) NOT NULL,
    "effectiveDate" timestamp(3) without time zone NOT NULL,
    justification text,
    status public."AppraisalStatus" DEFAULT 'PENDING'::public."AppraisalStatus" NOT NULL,
    "approverComments" text,
    "approvedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "subjectId" text NOT NULL,
    "creatorId" text NOT NULL,
    "approverId" text
);


--
-- Name: companies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.companies (
    id text NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    description text,
    logo text,
    status public."CompanyStatus" DEFAULT 'ACTIVE'::public."CompanyStatus" NOT NULL,
    address text,
    phone text,
    email text,
    website text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id text NOT NULL,
    type public."NotificationType" NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    link text,
    "isRead" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "userId" text NOT NULL
);


--
-- Name: performance_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.performance_reviews (
    id text NOT NULL,
    period public."ReviewPeriod" NOT NULL,
    "periodStart" timestamp(3) without time zone NOT NULL,
    "periodEnd" timestamp(3) without time zone NOT NULL,
    rating integer NOT NULL,
    strengths text,
    improvements text,
    goals text,
    comments text,
    status public."ReviewStatus" DEFAULT 'DRAFT'::public."ReviewStatus" NOT NULL,
    "acknowledgedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "subjectId" text NOT NULL,
    "authorId" text NOT NULL
);


--
-- Name: task_attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_attachments (
    id text NOT NULL,
    "fileName" text NOT NULL,
    "fileUrl" text NOT NULL,
    "fileSize" integer NOT NULL,
    "mimeType" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "taskId" text NOT NULL
);


--
-- Name: task_updates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_updates (
    id text NOT NULL,
    content text NOT NULL,
    progress integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "taskId" text NOT NULL,
    "authorId" text NOT NULL
);


--
-- Name: tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tasks (
    id text NOT NULL,
    title text NOT NULL,
    description text,
    status public."TaskStatus" DEFAULT 'PENDING'::public."TaskStatus" NOT NULL,
    priority public."TaskPriority" DEFAULT 'MEDIUM'::public."TaskPriority" NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    "dueDate" timestamp(3) without time zone,
    "startedAt" timestamp(3) without time zone,
    "completedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "companyId" text NOT NULL,
    "assigneeId" text,
    "creatorId" text NOT NULL,
    "editedById" text
);


--
-- Name: teams; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.teams (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "companyId" text NOT NULL,
    "managerId" text
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id text NOT NULL,
    email text NOT NULL,
    password text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    avatar text,
    phone text,
    role public."Role" DEFAULT 'ASSOCIATE'::public."Role" NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "lastLoginAt" timestamp(3) without time zone,
    "refreshToken" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "companyId" text,
    "teamId" text
);


--
-- Data for Name: activity_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.activity_logs (id, action, "entityType", "entityId", details, "ipAddress", "userAgent", "createdAt", "userId", "companyId") FROM stdin;
\.


--
-- Data for Name: appraisals; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.appraisals (id, "currentSalary", "recommendedSalary", "hikePercentage", "effectiveDate", justification, status, "approverComments", "approvedAt", "createdAt", "updatedAt", "subjectId", "creatorId", "approverId") FROM stdin;
\.


--
-- Data for Name: companies; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.companies (id, name, code, description, logo, status, address, phone, email, website, "createdAt", "updatedAt") FROM stdin;
cmmti68gq0001m86rrwbhmdy6	TechCorp Solutions	TECH-001	Leading technology solutions provider	\N	ACTIVE	\N	+1-555-0100	contact@techcorp.com	\N	2026-03-16 18:14:24.602	2026-03-16 18:14:24.602
cmmtj4s4e0000ojeb2036e0bt	testing	TESTING001	\N	\N	ACTIVE			dev@test.com	\N	2026-03-16 18:41:16.382	2026-03-16 18:41:16.382
cmmti68gt0002m86r5vi0owdo	FinanceHub Ltd	FIN-001	Financial services and consulting	\N	INACTIVE	\N	+1-555-0200	contact@financehub.com	\N	2026-03-16 18:14:24.605	2026-03-16 22:40:23.136
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notifications (id, type, title, message, link, "isRead", "createdAt", "userId") FROM stdin;
\.


--
-- Data for Name: performance_reviews; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.performance_reviews (id, period, "periodStart", "periodEnd", rating, strengths, improvements, goals, comments, status, "acknowledgedAt", "createdAt", "updatedAt", "subjectId", "authorId") FROM stdin;
\.


--
-- Data for Name: task_attachments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_attachments (id, "fileName", "fileUrl", "fileSize", "mimeType", "createdAt", "taskId") FROM stdin;
\.


--
-- Data for Name: task_updates; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.task_updates (id, content, progress, "createdAt", "taskId", "authorId") FROM stdin;
\.


--
-- Data for Name: tasks; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.tasks (id, title, description, status, priority, progress, "dueDate", "startedAt", "completedAt", "createdAt", "updatedAt", "companyId", "assigneeId", "creatorId", "editedById") FROM stdin;
cmmti68ha000im86rcvx3gwfk	Review code changes	Review pull requests for the authentication module	PENDING	MEDIUM	0	2026-03-19 18:14:24.616	\N	\N	2026-03-16 18:14:24.623	2026-03-16 18:14:24.623	cmmti68gq0001m86rrwbhmdy6	cmmti68h2000cm86rtyz6qkv7	cmmti68gw0006m86ry1n674by	\N
cmmti68hb000km86r6mtmugb4	Fix login bug	Investigate and fix the reported login issue on mobile devices	COMPLETED	CRITICAL	100	2026-03-14 18:14:24.616	\N	2026-03-16 18:14:24.616	2026-03-16 18:14:24.623	2026-03-16 18:14:24.623	cmmti68gq0001m86rrwbhmdy6	cmmti68h3000em86rxlew7lmr	cmmti68gw0006m86ry1n674by	\N
cmmtokt6s000h14hl95k17o45	Review code changes	Review pull requests for the authentication module	PENDING	MEDIUM	0	2026-03-19 21:13:42.338	\N	\N	2026-03-16 21:13:42.341	2026-03-16 21:13:42.341	cmmti68gq0001m86rrwbhmdy6	cmmti68h2000cm86rtyz6qkv7	cmmti68gw0006m86ry1n674by	\N
cmmtokt6t000j14hlvztt2ty7	Fix login bug	Investigate and fix the reported login issue on mobile devices	COMPLETED	CRITICAL	100	2026-03-14 21:13:42.338	\N	2026-03-16 21:13:42.338	2026-03-16 21:13:42.342	2026-03-16 21:13:42.342	cmmti68gq0001m86rrwbhmdy6	cmmti68h3000em86rxlew7lmr	cmmti68gw0006m86ry1n674by	\N
cmmtokt6r000f14hluq148e95	Complete project documentation	Write comprehensive documentation for the new API endpoints	COMPLETED	HIGH	100	2026-03-23 00:00:00	\N	2026-03-16 21:41:50.098	2026-03-16 21:13:42.339	2026-03-16 21:41:50.099	cmmti68gq0001m86rrwbhmdy6	cmmti68h0000am86r4ygmrjmo	cmmti68gw0006m86ry1n674by	\N
cmmtqtpeq0001t05vtzwthocs	Testing Manager Task	\N	REVIEW	MEDIUM	0	\N	\N	\N	2026-03-16 22:16:36.579	2026-03-16 22:20:01.078	cmmti68gq0001m86rrwbhmdy6	\N	cmmti68gw0006m86ry1n674by	\N
cmmtnlnyh0001rkwopjuvkxuz	Testing		COMPLETED	MEDIUM	100	\N	2026-03-16 22:20:05.293	2026-03-16 22:31:25.983	2026-03-16 20:46:22.602	2026-03-16 22:31:25.984	cmmti68gq0001m86rrwbhmdy6	cmmti68h0000am86r4ygmrjmo	cmmti68h0000am86r4ygmrjmo	cmmti68h0000am86r4ygmrjmo
cmmti68h7000gm86rguyhoyb4	Complete project documentation	Write comprehensive documentation for the new API endpoints	COMPLETED	HIGH	100	2026-03-23 18:14:24.616	2026-03-16 22:32:31.322	2026-03-16 22:34:57.276	2026-03-16 18:14:24.619	2026-03-16 22:34:57.277	cmmti68gq0001m86rrwbhmdy6	cmmti68h0000am86r4ygmrjmo	cmmti68gw0006m86ry1n674by	cmmti68h0000am86r4ygmrjmo
cmmu0bgej0001bx7ldyqkx7vb	Testing	\N	REVIEW	MEDIUM	0	2026-03-17 00:00:00	\N	\N	2026-03-17 02:42:21.258	2026-03-24 14:21:17.072	cmmti68gq0001m86rrwbhmdy6	cmmti68gw0006m86ry1n674by	cmmti68gj0000m86r9iy6gz2x	cmmti68gj0000m86r9iy6gz2x
cmmtqvqri0003t05voevmrrqf	Testing Associate Dev Task	\N	REVIEW	CRITICAL	0	2026-03-18 00:00:00	\N	\N	2026-03-16 22:18:11.646	2026-03-24 14:21:19.345	cmmti68gq0001m86rrwbhmdy6	cmmti68gw0006m86ry1n674by	cmmti68gw0006m86ry1n674by	cmmti68gj0000m86r9iy6gz2x
cmmtpw7fw0001ly5n0qdjqdrz	Testing	\N	REVIEW	MEDIUM	49	\N	2026-03-16 21:52:58.388	\N	2026-03-16 21:50:33.644	2026-03-24 14:21:28.246	cmmtj4s4e0000ojeb2036e0bt	cmmtnr8xz0001bsqt1bbx0w3j	cmmtokt6i000314hlz1k2ymu1	cmmti68gj0000m86r9iy6gz2x
\.


--
-- Data for Name: teams; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.teams (id, name, description, "createdAt", "updatedAt", "companyId", "managerId") FROM stdin;
cmmti68gx0008m86rnj58s4nq	Development Team	Core development team	2026-03-16 18:14:24.61	2026-03-16 18:14:24.61	cmmti68gq0001m86rrwbhmdy6	cmmti68gw0006m86ry1n674by
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, email, password, "firstName", "lastName", avatar, phone, role, "isActive", "lastLoginAt", "refreshToken", "createdAt", "updatedAt", "companyId", "teamId") FROM stdin;
cmmti68h2000cm86rtyz6qkv7	associate2@techcorp.com	$2b$10$PVJ9J9j4dZBJPAH0DhhTxOu4GZeHXKiEJIThTZgV0mwxfKRzLqbIa	Associate	2	\N	\N	ASSOCIATE	t	\N	\N	2026-03-16 18:14:24.614	2026-03-16 18:14:24.614	cmmti68gq0001m86rrwbhmdy6	cmmti68gx0008m86rnj58s4nq
cmmti68h3000em86rxlew7lmr	associate3@techcorp.com	$2b$10$PVJ9J9j4dZBJPAH0DhhTxOu4GZeHXKiEJIThTZgV0mwxfKRzLqbIa	Associate	3	\N	\N	ASSOCIATE	t	\N	\N	2026-03-16 18:14:24.615	2026-03-16 18:14:24.615	cmmti68gq0001m86rrwbhmdy6	cmmti68gx0008m86rnj58s4nq
cmmti68h0000am86r4ygmrjmo	associate1@techcorp.com	$2b$10$PVJ9J9j4dZBJPAH0DhhTxOu4GZeHXKiEJIThTZgV0mwxfKRzLqbIa	Associate	1	\N	\N	ASSOCIATE	t	2026-03-16 22:34:55.128	\N	2026-03-16 18:14:24.613	2026-03-16 22:35:10.729	cmmti68gq0001m86rrwbhmdy6	cmmti68gx0008m86rnj58s4nq
cmmtokt6i000314hlz1k2ymu1	abhaya@abhayapulse.com	$2b$10$nmvZ8GMeJ01NzaBVrGGQ8OhnFWKxyFXyoorj/c8vKUY4VcVCz0hma	Abhaya	Kumar	\N	\N	ADMIN	t	2026-03-16 22:39:22.274	eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjbW10b2t0NmkwMDAzMTRobHoxazJ5bXUxIiwiZW1haWwiOiJhYmhheWFAYWJoYXlhcHVsc2UuY29tIiwicm9sZSI6IkFETUlOIiwiY29tcGFueUlkIjpudWxsLCJpYXQiOjE3NzM3MDA3NjIsImV4cCI6MTc3NDMwNTU2Mn0.yilNaiFnhGnvXN52AlQN4sIzKA9nX4XCvUZ7PNi3uWg	2026-03-16 21:13:42.33	2026-03-16 22:39:22.274	\N	\N
cmmtnr8xz0001bsqt1bbx0w3j	testassoc@dev.vom	$2b$10$krBa/0fZzxwUa31x99jepu2keoLC4epuK.yBMSQTzm5ZIEhEf2dXC	Testing Associate	Dev	\N		ASSOCIATE	t	2026-03-16 20:51:51.121	\N	2026-03-16 20:50:43.08	2026-03-16 20:52:10.118	cmmtj4s4e0000ojeb2036e0bt	\N
cmmti68gj0000m86r9iy6gz2x	admin@abhayapulse.com	$2b$10$PVJ9J9j4dZBJPAH0DhhTxOu4GZeHXKiEJIThTZgV0mwxfKRzLqbIa	Super	Admin	\N	\N	SUPER_ADMIN	t	2026-03-24 20:25:53.72	eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjbW10aTY4Z2owMDAwbTg2cjlpeTZnejJ4IiwiZW1haWwiOiJhZG1pbkBhYmhheWFwdWxzZS5jb20iLCJyb2xlIjoiU1VQRVJfQURNSU4iLCJjb21wYW55SWQiOm51bGwsImlhdCI6MTc3NDM4Mzk1MywiZXhwIjoxNzc0OTg4NzUzfQ.-O5_o8d419JEmuAAKSLsCU2E6wtepjoK78YKDL32y8Y	2026-03-16 18:14:24.596	2026-03-24 20:25:53.72	\N	\N
cmmti68gw0006m86ry1n674by	manager@techcorp.com	$2b$10$PVJ9J9j4dZBJPAH0DhhTxOu4GZeHXKiEJIThTZgV0mwxfKRzLqbIa	Sarah	Johnson	\N	\N	MANAGER	t	2026-03-16 22:22:15.783	\N	2026-03-16 18:14:24.609	2026-03-16 22:25:44.796	cmmti68gq0001m86rrwbhmdy6	\N
\.


--
-- Name: activity_logs activity_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_pkey PRIMARY KEY (id);


--
-- Name: appraisals appraisals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appraisals
    ADD CONSTRAINT appraisals_pkey PRIMARY KEY (id);


--
-- Name: companies companies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.companies
    ADD CONSTRAINT companies_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: performance_reviews performance_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_reviews
    ADD CONSTRAINT performance_reviews_pkey PRIMARY KEY (id);


--
-- Name: task_attachments task_attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_attachments
    ADD CONSTRAINT task_attachments_pkey PRIMARY KEY (id);


--
-- Name: task_updates task_updates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_updates
    ADD CONSTRAINT task_updates_pkey PRIMARY KEY (id);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: teams teams_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: activity_logs_companyId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "activity_logs_companyId_idx" ON public.activity_logs USING btree ("companyId");


--
-- Name: activity_logs_createdAt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "activity_logs_createdAt_idx" ON public.activity_logs USING btree ("createdAt");


--
-- Name: activity_logs_entityType_entityId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "activity_logs_entityType_entityId_idx" ON public.activity_logs USING btree ("entityType", "entityId");


--
-- Name: activity_logs_userId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "activity_logs_userId_idx" ON public.activity_logs USING btree ("userId");


--
-- Name: appraisals_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX appraisals_status_idx ON public.appraisals USING btree (status);


--
-- Name: appraisals_subjectId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "appraisals_subjectId_idx" ON public.appraisals USING btree ("subjectId");


--
-- Name: companies_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX companies_code_key ON public.companies USING btree (code);


--
-- Name: companies_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX companies_status_idx ON public.companies USING btree (status);


--
-- Name: notifications_isRead_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "notifications_isRead_idx" ON public.notifications USING btree ("isRead");


--
-- Name: notifications_userId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "notifications_userId_idx" ON public.notifications USING btree ("userId");


--
-- Name: performance_reviews_authorId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "performance_reviews_authorId_idx" ON public.performance_reviews USING btree ("authorId");


--
-- Name: performance_reviews_period_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX performance_reviews_period_idx ON public.performance_reviews USING btree (period);


--
-- Name: performance_reviews_subjectId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "performance_reviews_subjectId_idx" ON public.performance_reviews USING btree ("subjectId");


--
-- Name: task_attachments_taskId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "task_attachments_taskId_idx" ON public.task_attachments USING btree ("taskId");


--
-- Name: task_updates_taskId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "task_updates_taskId_idx" ON public.task_updates USING btree ("taskId");


--
-- Name: tasks_assigneeId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "tasks_assigneeId_idx" ON public.tasks USING btree ("assigneeId");


--
-- Name: tasks_companyId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "tasks_companyId_idx" ON public.tasks USING btree ("companyId");


--
-- Name: tasks_dueDate_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "tasks_dueDate_idx" ON public.tasks USING btree ("dueDate");


--
-- Name: tasks_priority_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tasks_priority_idx ON public.tasks USING btree (priority);


--
-- Name: tasks_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tasks_status_idx ON public.tasks USING btree (status);


--
-- Name: teams_companyId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "teams_companyId_idx" ON public.teams USING btree ("companyId");


--
-- Name: teams_managerId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "teams_managerId_key" ON public.teams USING btree ("managerId");


--
-- Name: users_companyId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "users_companyId_idx" ON public.users USING btree ("companyId");


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: users_isActive_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "users_isActive_idx" ON public.users USING btree ("isActive");


--
-- Name: users_role_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_role_idx ON public.users USING btree (role);


--
-- Name: activity_logs activity_logs_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT "activity_logs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public.companies(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: activity_logs activity_logs_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT "activity_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: appraisals appraisals_approverId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appraisals
    ADD CONSTRAINT "appraisals_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: appraisals appraisals_creatorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appraisals
    ADD CONSTRAINT "appraisals_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: appraisals appraisals_subjectId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appraisals
    ADD CONSTRAINT "appraisals_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: notifications notifications_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: performance_reviews performance_reviews_authorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_reviews
    ADD CONSTRAINT "performance_reviews_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: performance_reviews performance_reviews_subjectId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_reviews
    ADD CONSTRAINT "performance_reviews_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: task_attachments task_attachments_taskId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_attachments
    ADD CONSTRAINT "task_attachments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES public.tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: task_updates task_updates_authorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_updates
    ADD CONSTRAINT "task_updates_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: task_updates task_updates_taskId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_updates
    ADD CONSTRAINT "task_updates_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES public.tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: tasks tasks_assigneeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT "tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: tasks tasks_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT "tasks_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public.companies(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: tasks tasks_creatorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT "tasks_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: tasks tasks_editedById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT "tasks_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: teams teams_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT "teams_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public.companies(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: teams teams_managerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT "teams_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_companyId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES public.companies(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_teamId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES public.teams(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict FRgSP2YTaQwGMgmDRgLqs6hkyWZog9aemlZJm0ihIt8R6wN6CpgCVauLdOKULoV

