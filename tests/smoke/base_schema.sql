--
-- PostgreSQL database dump
--

\restrict h2f4boWduJ5ZMLUf3mAcVo0N27gRZ7xqjZg38ITXpj38hUwGmYSXVXsBqvQlOZa

-- Dumped from database version 15.15 (Debian 15.15-1.pgdg12+1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)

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
-- Name: app; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA app;


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admin_invitations; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.admin_invitations (
    id uuid NOT NULL,
    invited_email character varying(255) NOT NULL,
    token_hash character varying(64) NOT NULL,
    role_slug character varying(50) DEFAULT 'admin'::character varying NOT NULL,
    invited_by_user_id uuid,
    accepted_by_user_id uuid,
    expires_at timestamp with time zone NOT NULL,
    accepted_at timestamp with time zone,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_logs; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.audit_logs (
    id uuid NOT NULL,
    actor_user_id uuid,
    event_type character varying(120) NOT NULL,
    target_type character varying(120) NOT NULL,
    target_id character varying(120),
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: manager_member_scopes; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.manager_member_scopes (
    id uuid NOT NULL,
    manager_user_id uuid NOT NULL,
    member_user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: password_reset_tokens; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.password_reset_tokens (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: permissions; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.permissions (
    id uuid NOT NULL,
    code character varying(100) NOT NULL,
    description character varying(255) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: project_join_requests; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.project_join_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    requester_user_id uuid NOT NULL,
    message text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    reviewed_by_user_id uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: project_members; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.project_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role character varying(20) DEFAULT 'member'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: project_workspace_revisions; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.project_workspace_revisions (
    id uuid NOT NULL,
    project_id uuid NOT NULL,
    author_user_id uuid NOT NULL,
    document jsonb DEFAULT '{}'::jsonb NOT NULL,
    changed_sections jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: project_workspaces; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.project_workspaces (
    id uuid NOT NULL,
    project_id uuid NOT NULL,
    document jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    pending_notification_sections jsonb DEFAULT '[]'::jsonb NOT NULL,
    notification_due_at timestamp with time zone,
    notification_last_actor_user_id uuid
);


--
-- Name: projects; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    name character varying(120) NOT NULL,
    slug character varying(140) NOT NULL,
    description text,
    visibility character varying(20) DEFAULT 'private'::character varying NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: refresh_sessions; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.refresh_sessions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    user_agent character varying(255),
    ip_address character varying(64),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: role_permissions; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.role_permissions (
    id uuid NOT NULL,
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: roles; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.roles (
    id uuid NOT NULL,
    slug character varying(50) NOT NULL,
    name character varying(100) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: stored_files; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.stored_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    storage_backend character varying(20) NOT NULL,
    storage_key character varying(255) NOT NULL,
    original_name character varying(255) NOT NULL,
    content_type character varying(120) NOT NULL,
    size_bytes bigint NOT NULL,
    visibility character varying(20) NOT NULL,
    checksum_sha256 character varying(64) NOT NULL,
    public_url character varying(500),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: subtasks; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.subtasks (
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    assignee_user_id uuid NOT NULL,
    created_by_user_id uuid,
    group_name character varying(120),
    title character varying(200) NOT NULL,
    description text,
    deadline_at timestamp with time zone,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: task_assignees; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.task_assignees (
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    user_id uuid NOT NULL,
    branch_order integer DEFAULT 0 NOT NULL,
    progress_percent integer DEFAULT 0 NOT NULL,
    total_subtasks_count integer DEFAULT 0 NOT NULL,
    completed_subtasks_count integer DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    quality_rating_1_to_5 integer,
    quality_note text,
    quality_rated_by uuid,
    quality_rated_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: task_email_logs; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.task_email_logs (
    id uuid NOT NULL,
    task_id uuid,
    assignee_user_id uuid,
    email_type character varying(40) NOT NULL,
    recipient_email character varying(255) NOT NULL,
    subject character varying(255) NOT NULL,
    status character varying(20) DEFAULT 'queued'::character varying NOT NULL,
    provider_message_id character varying(255),
    error_message text,
    triggered_by_user_id uuid,
    sent_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: task_progress_notes; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.task_progress_notes (
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    subtask_id uuid,
    author_user_id uuid NOT NULL,
    body text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tasks; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.tasks (
    id uuid NOT NULL,
    assignment_date date NOT NULL,
    created_by_user_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    description text,
    deadline_at timestamp with time zone,
    notes text,
    manual_progress_percent integer DEFAULT 0 NOT NULL,
    progress_percent integer DEFAULT 0 NOT NULL,
    total_assignees_count integer DEFAULT 0 NOT NULL,
    completed_assignees_count integer DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    archived_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    project_id uuid NOT NULL
);


--
-- Name: user_roles; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.user_roles (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    role_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: app; Owner: -
--

CREATE TABLE app.users (
    id uuid NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    full_name character varying(120) NOT NULL,
    account_status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    is_superuser boolean DEFAULT false NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    verification_code character varying(6),
    verification_code_expires_at timestamp with time zone,
    verification_code_sent_at timestamp with time zone,
    verification_flow character varying(32),
    oauth_provider character varying(20),
    oauth_provider_subject character varying(255),
    avatar_url character varying(500),
    preferred_language character varying(8) DEFAULT 'vi'::character varying NOT NULL
);


--
-- Name: admin_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    invited_by uuid,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    activated_at timestamp with time zone
);


--
-- Name: alembic_version; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);


--
-- Name: answer_feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.answer_feedback (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    answer_id uuid NOT NULL,
    overall_score numeric(5,2),
    summary text,
    strengths text[],
    improvements text[],
    model_used text,
    generated_at timestamp with time zone DEFAULT now()
);


--
-- Name: answers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    question_id integer NOT NULL,
    answer_text text DEFAULT ''::text NOT NULL,
    score numeric(3,1) DEFAULT 0 NOT NULL,
    feedback text DEFAULT ''::text NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    telemetry_data jsonb,
    CONSTRAINT answers_score_range_check CHECK (((score >= (0)::numeric) AND (score <= (10)::numeric)))
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    actor_role text,
    action text NOT NULL,
    target_type text,
    target_id uuid,
    metadata jsonb,
    ip_address inet,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: cv_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cv_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    filename text NOT NULL,
    storage_path text NOT NULL,
    parsed_text text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: experience_levels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.experience_levels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    order_index integer
);


--
-- Name: interview_follow_ups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.interview_follow_ups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    parent_answer_id uuid NOT NULL,
    follow_up_style character varying(20) DEFAULT 'clarify'::character varying NOT NULL,
    question_text text DEFAULT ''::text NOT NULL,
    answer_text text DEFAULT ''::text NOT NULL,
    score numeric(3,1) DEFAULT 0 NOT NULL,
    feedback text DEFAULT ''::text NOT NULL,
    telemetry_data jsonb,
    generated_at timestamp with time zone DEFAULT now() NOT NULL,
    answered_at timestamp with time zone,
    CONSTRAINT interview_follow_ups_score_check CHECK (((score >= (0)::numeric) AND (score <= (10)::numeric)))
);


--
-- Name: interview_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.interview_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role_id uuid,
    level_id uuid,
    cv_id uuid,
    title text,
    session_type text DEFAULT 'technical'::text,
    status text DEFAULT 'in_progress'::text NOT NULL,
    overall_score numeric(5,2),
    duration_secs integer,
    created_at timestamp with time zone DEFAULT now(),
    completed_at timestamp with time zone,
    CONSTRAINT interview_sessions_session_type_check CHECK ((session_type = ANY (ARRAY['technical'::text, 'behavioral'::text, 'mixed'::text]))),
    CONSTRAINT interview_sessions_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'completed'::text, 'abandoned'::text])))
);


--
-- Name: job_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL
);


--
-- Name: mentor_bookings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mentor_bookings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    mentor_id uuid NOT NULL,
    session_id uuid,
    status text DEFAULT 'pending'::text,
    scheduled_at timestamp with time zone,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT mentor_bookings_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'completed'::text, 'cancelled'::text])))
);


--
-- Name: mentor_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mentor_profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    bio text,
    specializations text[],
    years_of_exp integer,
    hourly_rate_vnd integer,
    is_verified boolean DEFAULT false,
    is_available boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: otp_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.otp_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    code character varying(6) NOT NULL,
    purpose character varying(50) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: payment_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    provider character varying(20) DEFAULT 'vnpay'::character varying NOT NULL,
    plan_tier character varying(20) NOT NULL,
    billing_period character varying(10) NOT NULL,
    amount_vnd integer NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    provider_order_ref character varying(64) NOT NULL,
    provider_transaction_no character varying(64),
    provider_response_code character varying(10),
    payment_url text,
    raw_payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payment_orders_amount_vnd_check CHECK ((amount_vnd > 0))
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    subscription_id uuid,
    amount_vnd integer NOT NULL,
    currency text DEFAULT 'VND'::text,
    gateway text,
    gateway_tx_id text,
    status text DEFAULT 'pending'::text,
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT payments_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'success'::text, 'failed'::text, 'refunded'::text])))
);


--
-- Name: plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.plans (
    code character varying(50) NOT NULL,
    name character varying(100) NOT NULL,
    price_cents integer NOT NULL,
    currency character varying(10) DEFAULT 'VND'::character varying NOT NULL,
    "interval" character varying(10) DEFAULT 'month'::character varying NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: qna_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.qna_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    thread_id uuid NOT NULL,
    role character varying(20) NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    structured_payload jsonb,
    selected_text text,
    attachment_name text,
    attachment_text text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT qna_messages_role_check CHECK (((role)::text = ANY ((ARRAY['user'::character varying, 'assistant'::character varying])::text[])))
);


--
-- Name: qna_threads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.qna_threads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'Invera QnA'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: question_bank; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.question_bank (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    role_id uuid,
    level_id uuid,
    question_text text NOT NULL,
    question_type text DEFAULT 'technical'::text,
    tags text[],
    difficulty integer,
    is_active boolean DEFAULT true,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT question_bank_difficulty_check CHECK (((difficulty >= 1) AND (difficulty <= 5))),
    CONSTRAINT question_bank_question_type_check CHECK ((question_type = ANY (ARRAY['technical'::text, 'behavioral'::text])))
);


--
-- Name: questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.questions (
    id integer NOT NULL,
    role character varying(50) NOT NULL,
    level character varying(20) NOT NULL,
    text text NOT NULL,
    category character varying(50) NOT NULL,
    difficulty character varying(10) DEFAULT 'medium'::character varying NOT NULL,
    ideal_answer text DEFAULT ''::text NOT NULL,
    major character varying(50) DEFAULT 'technology'::character varying,
    tags text[] DEFAULT ARRAY[]::text[] NOT NULL,
    text_en text,
    text_vi text,
    category_en text,
    category_vi text,
    ideal_answer_en text,
    ideal_answer_vi text,
    user_id uuid
);


--
-- Name: questions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.questions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: questions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.questions_id_seq OWNED BY public.questions.id;


--
-- Name: redeem_code_redemptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.redeem_code_redemptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    redeem_code character varying(64) NOT NULL,
    plan_tier character varying(20) NOT NULL,
    billing_period character varying(10) DEFAULT 'month'::character varying NOT NULL,
    redeemed_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: redeem_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.redeem_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code uuid NOT NULL,
    plan_tier character varying(20) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    redeemed_at timestamp with time zone,
    redeemed_by_user_id uuid,
    created_by_admin_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_redeem_codes_plan_tier CHECK (((plan_tier)::text = ANY ((ARRAY['basic'::character varying, 'pro'::character varying, 'premium'::character varying])::text[])))
);


--
-- Name: rubric_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rubric_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    answer_id uuid NOT NULL,
    criterion text NOT NULL,
    score numeric(3,1),
    feedback text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: rubrics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rubrics (
    id integer NOT NULL,
    role character varying(50) NOT NULL,
    level character varying(20) NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    weights jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: rubrics_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rubrics_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rubrics_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rubrics_id_seq OWNED BY public.rubrics.id;


--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schema_migrations (
    filename text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: session_answers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_id uuid NOT NULL,
    session_id uuid NOT NULL,
    answer_text text,
    audio_path text,
    transcript text,
    duration_secs integer,
    submitted_at timestamp with time zone DEFAULT now()
);


--
-- Name: session_question_sets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_question_sets (
    session_id uuid NOT NULL,
    question_id integer NOT NULL,
    "position" integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: session_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    question_bank_id uuid,
    question_text text NOT NULL,
    order_index integer NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role character varying(50) NOT NULL,
    level character varying(20) NOT NULL,
    mode character varying(20) DEFAULT 'text'::character varying NOT NULL,
    status character varying(20) DEFAULT 'IN_PROGRESS'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    major character varying(50) DEFAULT 'technology'::character varying,
    time_limit_minutes integer,
    evaluation_report text,
    practice_plan text,
    custom_questions jsonb,
    language character varying(5) DEFAULT 'vi'::character varying NOT NULL
);


--
-- Name: subscription_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscription_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    price_vnd integer DEFAULT 0 NOT NULL,
    max_sessions_per_month integer,
    has_history boolean DEFAULT false,
    has_analytics boolean DEFAULT false,
    has_pdf_export boolean DEFAULT false,
    has_mentor boolean DEFAULT false,
    description text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    plan_code character varying(50) NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    current_period_end timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    plan_code character varying(50),
    amount_cents integer NOT NULL,
    currency character varying(10) DEFAULT 'VND'::character varying NOT NULL,
    provider character varying(50) NOT NULL,
    provider_ref character varying(100),
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    phone text,
    location text,
    linkedin_url text,
    target_role text,
    years_of_exp integer,
    preferred_lang text DEFAULT 'vi'::text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT user_profiles_preferred_lang_check CHECK ((preferred_lang = ANY (ARRAY['vi'::text, 'en'::text])))
);


--
-- Name: user_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    plan_id uuid NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    started_at timestamp with time zone DEFAULT now(),
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT user_subscriptions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'expired'::text, 'cancelled'::text])))
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    password_hash text NOT NULL,
    full_name text,
    avatar_url text,
    role text DEFAULT 'user'::text NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    is_admin boolean DEFAULT false,
    reset_token character varying(64),
    reset_token_expires timestamp with time zone,
    provider character varying(20) DEFAULT 'local'::character varying,
    provider_id character varying(255),
    email_verified boolean DEFAULT false NOT NULL,
    verification_code character varying(6),
    verification_code_expires timestamp with time zone,
    verification_code_sent_at timestamp with time zone,
    plan_tier character varying(20) DEFAULT 'free_trial'::character varying NOT NULL,
    plan_status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    plan_billing_period character varying(10),
    plan_started_at timestamp with time zone,
    plan_expires_at timestamp with time zone,
    avatar_path text,
    resume_path text,
    resume_filename text,
    resume_size_bytes bigint,
    resume_content_type text,
    additional_sessions integer DEFAULT 0 NOT NULL,
    resume_text text,
    resume_questions jsonb,
    CONSTRAINT users_role_check CHECK ((role = ANY (ARRAY['user'::text, 'mentor'::text, 'admin'::text])))
);


--
-- Name: questions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions ALTER COLUMN id SET DEFAULT nextval('public.questions_id_seq'::regclass);


--
-- Name: rubrics id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rubrics ALTER COLUMN id SET DEFAULT nextval('public.rubrics_id_seq'::regclass);


--
-- Name: admin_invitations pk_admin_invitations; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.admin_invitations
    ADD CONSTRAINT pk_admin_invitations PRIMARY KEY (id);


--
-- Name: audit_logs pk_audit_logs; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.audit_logs
    ADD CONSTRAINT pk_audit_logs PRIMARY KEY (id);


--
-- Name: manager_member_scopes pk_manager_member_scopes; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.manager_member_scopes
    ADD CONSTRAINT pk_manager_member_scopes PRIMARY KEY (id);


--
-- Name: password_reset_tokens pk_password_reset_tokens; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.password_reset_tokens
    ADD CONSTRAINT pk_password_reset_tokens PRIMARY KEY (id);


--
-- Name: permissions pk_permissions; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.permissions
    ADD CONSTRAINT pk_permissions PRIMARY KEY (id);


--
-- Name: project_workspace_revisions pk_project_workspace_revisions; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_workspace_revisions
    ADD CONSTRAINT pk_project_workspace_revisions PRIMARY KEY (id);


--
-- Name: project_workspaces pk_project_workspaces; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_workspaces
    ADD CONSTRAINT pk_project_workspaces PRIMARY KEY (id);


--
-- Name: refresh_sessions pk_refresh_sessions; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.refresh_sessions
    ADD CONSTRAINT pk_refresh_sessions PRIMARY KEY (id);


--
-- Name: role_permissions pk_role_permissions; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.role_permissions
    ADD CONSTRAINT pk_role_permissions PRIMARY KEY (id);


--
-- Name: roles pk_roles; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.roles
    ADD CONSTRAINT pk_roles PRIMARY KEY (id);


--
-- Name: subtasks pk_subtasks; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.subtasks
    ADD CONSTRAINT pk_subtasks PRIMARY KEY (id);


--
-- Name: task_assignees pk_task_assignees; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_assignees
    ADD CONSTRAINT pk_task_assignees PRIMARY KEY (id);


--
-- Name: task_email_logs pk_task_email_logs; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_email_logs
    ADD CONSTRAINT pk_task_email_logs PRIMARY KEY (id);


--
-- Name: task_progress_notes pk_task_progress_notes; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_progress_notes
    ADD CONSTRAINT pk_task_progress_notes PRIMARY KEY (id);


--
-- Name: tasks pk_tasks; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.tasks
    ADD CONSTRAINT pk_tasks PRIMARY KEY (id);


--
-- Name: user_roles pk_user_roles; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.user_roles
    ADD CONSTRAINT pk_user_roles PRIMARY KEY (id);


--
-- Name: users pk_users; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.users
    ADD CONSTRAINT pk_users PRIMARY KEY (id);


--
-- Name: project_join_requests project_join_requests_pkey; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_join_requests
    ADD CONSTRAINT project_join_requests_pkey PRIMARY KEY (id);


--
-- Name: project_members project_members_pkey; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_members
    ADD CONSTRAINT project_members_pkey PRIMARY KEY (id);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: stored_files stored_files_pkey; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.stored_files
    ADD CONSTRAINT stored_files_pkey PRIMARY KEY (id);


--
-- Name: stored_files stored_files_storage_key_key; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.stored_files
    ADD CONSTRAINT stored_files_storage_key_key UNIQUE (storage_key);


--
-- Name: admin_invitations uq_admin_invitations_token_hash; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.admin_invitations
    ADD CONSTRAINT uq_admin_invitations_token_hash UNIQUE (token_hash);


--
-- Name: manager_member_scopes uq_manager_member_scopes_manager_user_id_member_user_id; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.manager_member_scopes
    ADD CONSTRAINT uq_manager_member_scopes_manager_user_id_member_user_id UNIQUE (manager_user_id, member_user_id);


--
-- Name: password_reset_tokens uq_password_reset_tokens_token_hash; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.password_reset_tokens
    ADD CONSTRAINT uq_password_reset_tokens_token_hash UNIQUE (token_hash);


--
-- Name: permissions uq_permissions_code; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.permissions
    ADD CONSTRAINT uq_permissions_code UNIQUE (code);


--
-- Name: project_workspaces uq_project_workspaces_project_id; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_workspaces
    ADD CONSTRAINT uq_project_workspaces_project_id UNIQUE (project_id);


--
-- Name: refresh_sessions uq_refresh_sessions_token_hash; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.refresh_sessions
    ADD CONSTRAINT uq_refresh_sessions_token_hash UNIQUE (token_hash);


--
-- Name: role_permissions uq_role_permissions_role_id_permission_id; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.role_permissions
    ADD CONSTRAINT uq_role_permissions_role_id_permission_id UNIQUE (role_id, permission_id);


--
-- Name: roles uq_roles_slug; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.roles
    ADD CONSTRAINT uq_roles_slug UNIQUE (slug);


--
-- Name: task_assignees uq_task_assignees_task_id_user_id; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_assignees
    ADD CONSTRAINT uq_task_assignees_task_id_user_id UNIQUE (task_id, user_id);


--
-- Name: user_roles uq_user_roles_user_id_role_id; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.user_roles
    ADD CONSTRAINT uq_user_roles_user_id_role_id UNIQUE (user_id, role_id);


--
-- Name: users uq_users_email; Type: CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.users
    ADD CONSTRAINT uq_users_email UNIQUE (email);


--
-- Name: admin_invites admin_invites_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_invites
    ADD CONSTRAINT admin_invites_email_key UNIQUE (email);


--
-- Name: admin_invites admin_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_invites
    ADD CONSTRAINT admin_invites_pkey PRIMARY KEY (id);


--
-- Name: alembic_version alembic_version_pkc; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);


--
-- Name: answer_feedback answer_feedback_answer_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answer_feedback
    ADD CONSTRAINT answer_feedback_answer_id_key UNIQUE (answer_id);


--
-- Name: answer_feedback answer_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answer_feedback
    ADD CONSTRAINT answer_feedback_pkey PRIMARY KEY (id);


--
-- Name: answers answers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answers
    ADD CONSTRAINT answers_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: cv_documents cv_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cv_documents
    ADD CONSTRAINT cv_documents_pkey PRIMARY KEY (id);


--
-- Name: experience_levels experience_levels_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.experience_levels
    ADD CONSTRAINT experience_levels_name_key UNIQUE (name);


--
-- Name: experience_levels experience_levels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.experience_levels
    ADD CONSTRAINT experience_levels_pkey PRIMARY KEY (id);


--
-- Name: interview_follow_ups interview_follow_ups_parent_answer_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_follow_ups
    ADD CONSTRAINT interview_follow_ups_parent_answer_id_key UNIQUE (parent_answer_id);


--
-- Name: interview_follow_ups interview_follow_ups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_follow_ups
    ADD CONSTRAINT interview_follow_ups_pkey PRIMARY KEY (id);


--
-- Name: interview_sessions interview_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_sessions
    ADD CONSTRAINT interview_sessions_pkey PRIMARY KEY (id);


--
-- Name: job_roles job_roles_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_roles
    ADD CONSTRAINT job_roles_name_key UNIQUE (name);


--
-- Name: job_roles job_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_roles
    ADD CONSTRAINT job_roles_pkey PRIMARY KEY (id);


--
-- Name: job_roles job_roles_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_roles
    ADD CONSTRAINT job_roles_slug_key UNIQUE (slug);


--
-- Name: mentor_bookings mentor_bookings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentor_bookings
    ADD CONSTRAINT mentor_bookings_pkey PRIMARY KEY (id);


--
-- Name: mentor_profiles mentor_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentor_profiles
    ADD CONSTRAINT mentor_profiles_pkey PRIMARY KEY (id);


--
-- Name: mentor_profiles mentor_profiles_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentor_profiles
    ADD CONSTRAINT mentor_profiles_user_id_key UNIQUE (user_id);


--
-- Name: otp_codes otp_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_codes
    ADD CONSTRAINT otp_codes_pkey PRIMARY KEY (id);


--
-- Name: payment_orders payment_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_orders
    ADD CONSTRAINT payment_orders_pkey PRIMARY KEY (id);


--
-- Name: payment_orders payment_orders_provider_order_ref_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_orders
    ADD CONSTRAINT payment_orders_provider_order_ref_key UNIQUE (provider_order_ref);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: plans plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.plans
    ADD CONSTRAINT plans_pkey PRIMARY KEY (code);


--
-- Name: qna_messages qna_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qna_messages
    ADD CONSTRAINT qna_messages_pkey PRIMARY KEY (id);


--
-- Name: qna_threads qna_threads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qna_threads
    ADD CONSTRAINT qna_threads_pkey PRIMARY KEY (id);


--
-- Name: qna_threads qna_threads_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qna_threads
    ADD CONSTRAINT qna_threads_user_id_key UNIQUE (user_id);


--
-- Name: question_bank question_bank_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_bank
    ADD CONSTRAINT question_bank_pkey PRIMARY KEY (id);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: redeem_code_redemptions redeem_code_redemptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redeem_code_redemptions
    ADD CONSTRAINT redeem_code_redemptions_pkey PRIMARY KEY (id);


--
-- Name: redeem_codes redeem_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redeem_codes
    ADD CONSTRAINT redeem_codes_code_key UNIQUE (code);


--
-- Name: redeem_codes redeem_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redeem_codes
    ADD CONSTRAINT redeem_codes_pkey PRIMARY KEY (id);


--
-- Name: rubric_scores rubric_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rubric_scores
    ADD CONSTRAINT rubric_scores_pkey PRIMARY KEY (id);


--
-- Name: rubrics rubrics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rubrics
    ADD CONSTRAINT rubrics_pkey PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (filename);


--
-- Name: session_answers session_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_answers
    ADD CONSTRAINT session_answers_pkey PRIMARY KEY (id);


--
-- Name: session_question_sets session_question_sets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_question_sets
    ADD CONSTRAINT session_question_sets_pkey PRIMARY KEY (session_id, question_id);


--
-- Name: session_questions session_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_questions
    ADD CONSTRAINT session_questions_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_time_limit_minutes_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.sessions
    ADD CONSTRAINT sessions_time_limit_minutes_check CHECK (((time_limit_minutes IS NULL) OR ((time_limit_minutes > 0) AND ((time_limit_minutes % 5) = 0)))) NOT VALID;


--
-- Name: subscription_plans subscription_plans_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_plans
    ADD CONSTRAINT subscription_plans_name_key UNIQUE (name);


--
-- Name: subscription_plans subscription_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_plans
    ADD CONSTRAINT subscription_plans_pkey PRIMARY KEY (id);


--
-- Name: subscriptions subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);


--
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);


--
-- Name: user_profiles user_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (id);


--
-- Name: user_profiles user_profiles_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_user_id_key UNIQUE (user_id);


--
-- Name: user_subscriptions user_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_subscriptions
    ADD CONSTRAINT user_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: ix_admin_invitations_accepted_by_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_admin_invitations_accepted_by_user_id ON app.admin_invitations USING btree (accepted_by_user_id);


--
-- Name: ix_admin_invitations_expires_at; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_admin_invitations_expires_at ON app.admin_invitations USING btree (expires_at);


--
-- Name: ix_admin_invitations_invited_by_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_admin_invitations_invited_by_user_id ON app.admin_invitations USING btree (invited_by_user_id);


--
-- Name: ix_admin_invitations_invited_email; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_admin_invitations_invited_email ON app.admin_invitations USING btree (invited_email);


--
-- Name: ix_admin_invitations_token_hash; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_admin_invitations_token_hash ON app.admin_invitations USING btree (token_hash);


--
-- Name: ix_audit_logs_actor_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_audit_logs_actor_user_id ON app.audit_logs USING btree (actor_user_id);


--
-- Name: ix_audit_logs_event_type; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_audit_logs_event_type ON app.audit_logs USING btree (event_type);


--
-- Name: ix_manager_member_scopes_manager_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_manager_member_scopes_manager_user_id ON app.manager_member_scopes USING btree (manager_user_id);


--
-- Name: ix_manager_member_scopes_member_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_manager_member_scopes_member_user_id ON app.manager_member_scopes USING btree (member_user_id);


--
-- Name: ix_password_reset_tokens_token_hash; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_password_reset_tokens_token_hash ON app.password_reset_tokens USING btree (token_hash);


--
-- Name: ix_password_reset_tokens_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_password_reset_tokens_user_id ON app.password_reset_tokens USING btree (user_id);


--
-- Name: ix_permissions_code; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_permissions_code ON app.permissions USING btree (code);


--
-- Name: ix_project_join_requests_project_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_join_requests_project_id ON app.project_join_requests USING btree (project_id);


--
-- Name: ix_project_join_requests_requester_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_join_requests_requester_user_id ON app.project_join_requests USING btree (requester_user_id);


--
-- Name: ix_project_join_requests_status; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_join_requests_status ON app.project_join_requests USING btree (status);


--
-- Name: ix_project_members_project_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_members_project_id ON app.project_members USING btree (project_id);


--
-- Name: ix_project_members_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_members_user_id ON app.project_members USING btree (user_id);


--
-- Name: ix_project_workspace_revisions_author_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_workspace_revisions_author_user_id ON app.project_workspace_revisions USING btree (author_user_id);


--
-- Name: ix_project_workspace_revisions_project_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_workspace_revisions_project_id ON app.project_workspace_revisions USING btree (project_id);


--
-- Name: ix_project_workspaces_project_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_project_workspaces_project_id ON app.project_workspaces USING btree (project_id);


--
-- Name: ix_projects_owner_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_projects_owner_id ON app.projects USING btree (owner_id);


--
-- Name: ix_refresh_sessions_token_hash; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_refresh_sessions_token_hash ON app.refresh_sessions USING btree (token_hash);


--
-- Name: ix_refresh_sessions_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_refresh_sessions_user_id ON app.refresh_sessions USING btree (user_id);


--
-- Name: ix_roles_slug; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_roles_slug ON app.roles USING btree (slug);


--
-- Name: ix_stored_files_owner_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_stored_files_owner_id ON app.stored_files USING btree (owner_id);


--
-- Name: ix_subtasks_assignee_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_subtasks_assignee_user_id ON app.subtasks USING btree (assignee_user_id);


--
-- Name: ix_subtasks_completed_at; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_subtasks_completed_at ON app.subtasks USING btree (completed_at);


--
-- Name: ix_subtasks_deadline_at; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_subtasks_deadline_at ON app.subtasks USING btree (deadline_at);


--
-- Name: ix_subtasks_task_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_subtasks_task_id ON app.subtasks USING btree (task_id);


--
-- Name: ix_task_assignees_completed_at; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_assignees_completed_at ON app.task_assignees USING btree (completed_at);


--
-- Name: ix_task_assignees_task_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_assignees_task_id ON app.task_assignees USING btree (task_id);


--
-- Name: ix_task_assignees_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_assignees_user_id ON app.task_assignees USING btree (user_id);


--
-- Name: ix_task_email_logs_assignee_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_email_logs_assignee_user_id ON app.task_email_logs USING btree (assignee_user_id);


--
-- Name: ix_task_email_logs_email_type; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_email_logs_email_type ON app.task_email_logs USING btree (email_type);


--
-- Name: ix_task_email_logs_status; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_email_logs_status ON app.task_email_logs USING btree (status);


--
-- Name: ix_task_email_logs_task_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_email_logs_task_id ON app.task_email_logs USING btree (task_id);


--
-- Name: ix_task_progress_notes_author_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_progress_notes_author_user_id ON app.task_progress_notes USING btree (author_user_id);


--
-- Name: ix_task_progress_notes_subtask_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_progress_notes_subtask_id ON app.task_progress_notes USING btree (subtask_id);


--
-- Name: ix_task_progress_notes_task_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_task_progress_notes_task_id ON app.task_progress_notes USING btree (task_id);


--
-- Name: ix_tasks_archived_at; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_tasks_archived_at ON app.tasks USING btree (archived_at);


--
-- Name: ix_tasks_completed_at; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_tasks_completed_at ON app.tasks USING btree (completed_at);


--
-- Name: ix_tasks_created_by_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_tasks_created_by_user_id ON app.tasks USING btree (created_by_user_id);


--
-- Name: ix_tasks_deadline_at; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_tasks_deadline_at ON app.tasks USING btree (deadline_at);


--
-- Name: ix_tasks_project_id; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_tasks_project_id ON app.tasks USING btree (project_id);


--
-- Name: ix_users_account_status; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_users_account_status ON app.users USING btree (account_status);


--
-- Name: ix_users_email; Type: INDEX; Schema: app; Owner: -
--

CREATE INDEX ix_users_email ON app.users USING btree (email);


--
-- Name: uq_project_join_requests_project_id_requester_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE UNIQUE INDEX uq_project_join_requests_project_id_requester_user_id ON app.project_join_requests USING btree (project_id, requester_user_id);


--
-- Name: uq_project_members_project_id_user_id; Type: INDEX; Schema: app; Owner: -
--

CREATE UNIQUE INDEX uq_project_members_project_id_user_id ON app.project_members USING btree (project_id, user_id);


--
-- Name: uq_projects_slug; Type: INDEX; Schema: app; Owner: -
--

CREATE UNIQUE INDEX uq_projects_slug ON app.projects USING btree (slug);


--
-- Name: idx_admin_invites_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_invites_status ON public.admin_invites USING btree (status);


--
-- Name: idx_answers_session_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_answers_session_id ON public.answers USING btree (session_id);


--
-- Name: idx_audit_actor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_actor ON public.audit_logs USING btree (actor_id, created_at DESC);


--
-- Name: idx_cv_docs_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cv_docs_user ON public.cv_documents USING btree (user_id);


--
-- Name: idx_feedback_answer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_feedback_answer ON public.answer_feedback USING btree (answer_id);


--
-- Name: idx_interview_follow_ups_session_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_interview_follow_ups_session_id ON public.interview_follow_ups USING btree (session_id);


--
-- Name: idx_mentor_book_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mentor_book_user ON public.mentor_bookings USING btree (user_id);


--
-- Name: idx_otp_purpose; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otp_purpose ON public.otp_codes USING btree (purpose);


--
-- Name: idx_otp_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otp_user ON public.otp_codes USING btree (user_id);


--
-- Name: idx_payment_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_orders_status ON public.payment_orders USING btree (status);


--
-- Name: idx_payment_orders_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_orders_user_id ON public.payment_orders USING btree (user_id);


--
-- Name: idx_payments_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_user ON public.payments USING btree (user_id, created_at DESC);


--
-- Name: idx_qbank_role_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_qbank_role_level ON public.question_bank USING btree (role_id, level_id);


--
-- Name: idx_qna_messages_thread_id_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_qna_messages_thread_id_created_at ON public.qna_messages USING btree (thread_id, created_at);


--
-- Name: idx_qna_threads_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_qna_threads_user_id ON public.qna_threads USING btree (user_id);


--
-- Name: idx_questions_major; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_questions_major ON public.questions USING btree (major);


--
-- Name: idx_questions_major_role_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_questions_major_role_level ON public.questions USING btree (major, role, level);


--
-- Name: idx_questions_role_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_questions_role_level ON public.questions USING btree (role, level);


--
-- Name: idx_questions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_questions_user_id ON public.questions USING btree (user_id);


--
-- Name: idx_redeem_code_redemptions_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_redeem_code_redemptions_code ON public.redeem_code_redemptions USING btree (redeem_code);


--
-- Name: idx_redeem_code_redemptions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_redeem_code_redemptions_user_id ON public.redeem_code_redemptions USING btree (user_id);


--
-- Name: idx_redeem_codes_expires_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_redeem_codes_expires_at ON public.redeem_codes USING btree (expires_at);


--
-- Name: idx_redeem_codes_plan_tier; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_redeem_codes_plan_tier ON public.redeem_codes USING btree (plan_tier);


--
-- Name: idx_redeem_codes_redeemed_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_redeem_codes_redeemed_at ON public.redeem_codes USING btree (redeemed_at);


--
-- Name: idx_rubric_answer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rubric_answer ON public.rubric_scores USING btree (answer_id);


--
-- Name: idx_sa_question; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sa_question ON public.session_answers USING btree (question_id);


--
-- Name: idx_sa_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sa_session ON public.session_answers USING btree (session_id);


--
-- Name: idx_session_question_sets_position; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_session_question_sets_position ON public.session_question_sets USING btree (session_id, "position");


--
-- Name: idx_sessions_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_created_at ON public.sessions USING btree (created_at);


--
-- Name: idx_sessions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_status ON public.interview_sessions USING btree (status);


--
-- Name: idx_sessions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_user ON public.interview_sessions USING btree (user_id);


--
-- Name: idx_sessions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_user_id ON public.sessions USING btree (user_id);


--
-- Name: idx_sq_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sq_session ON public.session_questions USING btree (session_id);


--
-- Name: idx_subscriptions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_subscriptions_user ON public.subscriptions USING btree (user_id);


--
-- Name: idx_transactions_provider_ref; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_provider_ref ON public.transactions USING btree (provider_ref);


--
-- Name: idx_transactions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_user ON public.transactions USING btree (user_id);


--
-- Name: idx_user_subs_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_subs_user ON public.user_subscriptions USING btree (user_id);


--
-- Name: idx_users_provider_provider_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_users_provider_provider_id ON public.users USING btree (provider, provider_id) WHERE ((provider)::text <> 'local'::text);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- Name: idx_users_verification_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_verification_code ON public.users USING btree (verification_code) WHERE (verification_code IS NOT NULL);


--
-- Name: uq_rubrics_role_level; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_rubrics_role_level ON public.rubrics USING btree (role, level);


--
-- Name: admin_invitations fk_admin_invitations_accepted_by_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.admin_invitations
    ADD CONSTRAINT fk_admin_invitations_accepted_by_user_id_users FOREIGN KEY (accepted_by_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: admin_invitations fk_admin_invitations_invited_by_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.admin_invitations
    ADD CONSTRAINT fk_admin_invitations_invited_by_user_id_users FOREIGN KEY (invited_by_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: audit_logs fk_audit_logs_actor_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.audit_logs
    ADD CONSTRAINT fk_audit_logs_actor_user_id_users FOREIGN KEY (actor_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: manager_member_scopes fk_manager_member_scopes_manager_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.manager_member_scopes
    ADD CONSTRAINT fk_manager_member_scopes_manager_user_id_users FOREIGN KEY (manager_user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: manager_member_scopes fk_manager_member_scopes_member_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.manager_member_scopes
    ADD CONSTRAINT fk_manager_member_scopes_member_user_id_users FOREIGN KEY (member_user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: password_reset_tokens fk_password_reset_tokens_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.password_reset_tokens
    ADD CONSTRAINT fk_password_reset_tokens_user_id_users FOREIGN KEY (user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: project_workspace_revisions fk_project_workspace_revisions_author_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_workspace_revisions
    ADD CONSTRAINT fk_project_workspace_revisions_author_user_id_users FOREIGN KEY (author_user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: project_workspace_revisions fk_project_workspace_revisions_project_id_projects; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_workspace_revisions
    ADD CONSTRAINT fk_project_workspace_revisions_project_id_projects FOREIGN KEY (project_id) REFERENCES app.projects(id) ON DELETE CASCADE;


--
-- Name: project_workspaces fk_project_workspaces_notification_last_actor_user_id; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_workspaces
    ADD CONSTRAINT fk_project_workspaces_notification_last_actor_user_id FOREIGN KEY (notification_last_actor_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: project_workspaces fk_project_workspaces_project_id_projects; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_workspaces
    ADD CONSTRAINT fk_project_workspaces_project_id_projects FOREIGN KEY (project_id) REFERENCES app.projects(id) ON DELETE CASCADE;


--
-- Name: refresh_sessions fk_refresh_sessions_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.refresh_sessions
    ADD CONSTRAINT fk_refresh_sessions_user_id_users FOREIGN KEY (user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: role_permissions fk_role_permissions_permission_id_permissions; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.role_permissions
    ADD CONSTRAINT fk_role_permissions_permission_id_permissions FOREIGN KEY (permission_id) REFERENCES app.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions fk_role_permissions_role_id_roles; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.role_permissions
    ADD CONSTRAINT fk_role_permissions_role_id_roles FOREIGN KEY (role_id) REFERENCES app.roles(id) ON DELETE CASCADE;


--
-- Name: subtasks fk_subtasks_assignee_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.subtasks
    ADD CONSTRAINT fk_subtasks_assignee_user_id_users FOREIGN KEY (assignee_user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: subtasks fk_subtasks_created_by_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.subtasks
    ADD CONSTRAINT fk_subtasks_created_by_user_id_users FOREIGN KEY (created_by_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: subtasks fk_subtasks_task_id_tasks; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.subtasks
    ADD CONSTRAINT fk_subtasks_task_id_tasks FOREIGN KEY (task_id) REFERENCES app.tasks(id) ON DELETE CASCADE;


--
-- Name: task_assignees fk_task_assignees_quality_rated_by_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_assignees
    ADD CONSTRAINT fk_task_assignees_quality_rated_by_users FOREIGN KEY (quality_rated_by) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: task_assignees fk_task_assignees_task_id_tasks; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_assignees
    ADD CONSTRAINT fk_task_assignees_task_id_tasks FOREIGN KEY (task_id) REFERENCES app.tasks(id) ON DELETE CASCADE;


--
-- Name: task_assignees fk_task_assignees_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_assignees
    ADD CONSTRAINT fk_task_assignees_user_id_users FOREIGN KEY (user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: task_email_logs fk_task_email_logs_assignee_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_email_logs
    ADD CONSTRAINT fk_task_email_logs_assignee_user_id_users FOREIGN KEY (assignee_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: task_email_logs fk_task_email_logs_task_id_tasks; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_email_logs
    ADD CONSTRAINT fk_task_email_logs_task_id_tasks FOREIGN KEY (task_id) REFERENCES app.tasks(id) ON DELETE CASCADE;


--
-- Name: task_email_logs fk_task_email_logs_triggered_by_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_email_logs
    ADD CONSTRAINT fk_task_email_logs_triggered_by_user_id_users FOREIGN KEY (triggered_by_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: task_progress_notes fk_task_progress_notes_author_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_progress_notes
    ADD CONSTRAINT fk_task_progress_notes_author_user_id_users FOREIGN KEY (author_user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: task_progress_notes fk_task_progress_notes_subtask_id_subtasks; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_progress_notes
    ADD CONSTRAINT fk_task_progress_notes_subtask_id_subtasks FOREIGN KEY (subtask_id) REFERENCES app.subtasks(id) ON DELETE CASCADE;


--
-- Name: task_progress_notes fk_task_progress_notes_task_id_tasks; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.task_progress_notes
    ADD CONSTRAINT fk_task_progress_notes_task_id_tasks FOREIGN KEY (task_id) REFERENCES app.tasks(id) ON DELETE CASCADE;


--
-- Name: tasks fk_tasks_created_by_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.tasks
    ADD CONSTRAINT fk_tasks_created_by_user_id_users FOREIGN KEY (created_by_user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: user_roles fk_user_roles_role_id_roles; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.user_roles
    ADD CONSTRAINT fk_user_roles_role_id_roles FOREIGN KEY (role_id) REFERENCES app.roles(id) ON DELETE CASCADE;


--
-- Name: user_roles fk_user_roles_user_id_users; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.user_roles
    ADD CONSTRAINT fk_user_roles_user_id_users FOREIGN KEY (user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: project_join_requests project_join_requests_project_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_join_requests
    ADD CONSTRAINT project_join_requests_project_id_fkey FOREIGN KEY (project_id) REFERENCES app.projects(id) ON DELETE CASCADE;


--
-- Name: project_join_requests project_join_requests_requester_user_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_join_requests
    ADD CONSTRAINT project_join_requests_requester_user_id_fkey FOREIGN KEY (requester_user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: project_join_requests project_join_requests_reviewed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_join_requests
    ADD CONSTRAINT project_join_requests_reviewed_by_user_id_fkey FOREIGN KEY (reviewed_by_user_id) REFERENCES app.users(id) ON DELETE SET NULL;


--
-- Name: project_members project_members_project_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_members
    ADD CONSTRAINT project_members_project_id_fkey FOREIGN KEY (project_id) REFERENCES app.projects(id) ON DELETE CASCADE;


--
-- Name: project_members project_members_user_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.project_members
    ADD CONSTRAINT project_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: projects projects_owner_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.projects
    ADD CONSTRAINT projects_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: stored_files stored_files_owner_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: -
--

ALTER TABLE ONLY app.stored_files
    ADD CONSTRAINT stored_files_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: admin_invites admin_invites_invited_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_invites
    ADD CONSTRAINT admin_invites_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: answer_feedback answer_feedback_answer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answer_feedback
    ADD CONSTRAINT answer_feedback_answer_id_fkey FOREIGN KEY (answer_id) REFERENCES public.session_answers(id) ON DELETE CASCADE;


--
-- Name: answers answers_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answers
    ADD CONSTRAINT answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id);


--
-- Name: answers answers_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answers
    ADD CONSTRAINT answers_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: audit_logs audit_logs_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: cv_documents cv_documents_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cv_documents
    ADD CONSTRAINT cv_documents_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: interview_follow_ups interview_follow_ups_parent_answer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_follow_ups
    ADD CONSTRAINT interview_follow_ups_parent_answer_id_fkey FOREIGN KEY (parent_answer_id) REFERENCES public.answers(id) ON DELETE CASCADE;


--
-- Name: interview_follow_ups interview_follow_ups_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_follow_ups
    ADD CONSTRAINT interview_follow_ups_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: interview_sessions interview_sessions_cv_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_sessions
    ADD CONSTRAINT interview_sessions_cv_id_fkey FOREIGN KEY (cv_id) REFERENCES public.cv_documents(id);


--
-- Name: interview_sessions interview_sessions_level_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_sessions
    ADD CONSTRAINT interview_sessions_level_id_fkey FOREIGN KEY (level_id) REFERENCES public.experience_levels(id);


--
-- Name: interview_sessions interview_sessions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_sessions
    ADD CONSTRAINT interview_sessions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.job_roles(id);


--
-- Name: interview_sessions interview_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interview_sessions
    ADD CONSTRAINT interview_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: mentor_bookings mentor_bookings_mentor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentor_bookings
    ADD CONSTRAINT mentor_bookings_mentor_id_fkey FOREIGN KEY (mentor_id) REFERENCES public.mentor_profiles(id);


--
-- Name: mentor_bookings mentor_bookings_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentor_bookings
    ADD CONSTRAINT mentor_bookings_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.interview_sessions(id);


--
-- Name: mentor_bookings mentor_bookings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentor_bookings
    ADD CONSTRAINT mentor_bookings_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: mentor_profiles mentor_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentor_profiles
    ADD CONSTRAINT mentor_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: otp_codes otp_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.otp_codes
    ADD CONSTRAINT otp_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: payment_orders payment_orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_orders
    ADD CONSTRAINT payment_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: payments payments_subscription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES public.user_subscriptions(id);


--
-- Name: payments payments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: qna_messages qna_messages_thread_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qna_messages
    ADD CONSTRAINT qna_messages_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.qna_threads(id) ON DELETE CASCADE;


--
-- Name: qna_threads qna_threads_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.qna_threads
    ADD CONSTRAINT qna_threads_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: question_bank question_bank_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_bank
    ADD CONSTRAINT question_bank_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: question_bank question_bank_level_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_bank
    ADD CONSTRAINT question_bank_level_id_fkey FOREIGN KEY (level_id) REFERENCES public.experience_levels(id);


--
-- Name: question_bank question_bank_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.question_bank
    ADD CONSTRAINT question_bank_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.job_roles(id);


--
-- Name: questions questions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: redeem_code_redemptions redeem_code_redemptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redeem_code_redemptions
    ADD CONSTRAINT redeem_code_redemptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: redeem_codes redeem_codes_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redeem_codes
    ADD CONSTRAINT redeem_codes_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: redeem_codes redeem_codes_redeemed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redeem_codes
    ADD CONSTRAINT redeem_codes_redeemed_by_user_id_fkey FOREIGN KEY (redeemed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: rubric_scores rubric_scores_answer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rubric_scores
    ADD CONSTRAINT rubric_scores_answer_id_fkey FOREIGN KEY (answer_id) REFERENCES public.session_answers(id) ON DELETE CASCADE;


--
-- Name: session_answers session_answers_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_answers
    ADD CONSTRAINT session_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.session_questions(id) ON DELETE CASCADE;


--
-- Name: session_answers session_answers_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_answers
    ADD CONSTRAINT session_answers_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.interview_sessions(id) ON DELETE CASCADE;


--
-- Name: session_question_sets session_question_sets_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_question_sets
    ADD CONSTRAINT session_question_sets_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: session_question_sets session_question_sets_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_question_sets
    ADD CONSTRAINT session_question_sets_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: session_questions session_questions_question_bank_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_questions
    ADD CONSTRAINT session_questions_question_bank_id_fkey FOREIGN KEY (question_bank_id) REFERENCES public.question_bank(id);


--
-- Name: session_questions session_questions_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_questions
    ADD CONSTRAINT session_questions_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.interview_sessions(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: subscriptions subscriptions_plan_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_plan_code_fkey FOREIGN KEY (plan_code) REFERENCES public.plans(code);


--
-- Name: subscriptions subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: transactions transactions_plan_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_plan_code_fkey FOREIGN KEY (plan_code) REFERENCES public.plans(code);


--
-- Name: transactions transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_profiles user_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_subscriptions user_subscriptions_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_subscriptions
    ADD CONSTRAINT user_subscriptions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.subscription_plans(id);


--
-- Name: user_subscriptions user_subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_subscriptions
    ADD CONSTRAINT user_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict h2f4boWduJ5ZMLUf3mAcVo0N27gRZ7xqjZg38ITXpj38hUwGmYSXVXsBqvQlOZa

