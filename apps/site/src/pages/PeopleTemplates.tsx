import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Avatar,
  Badge,
  Button,
  Callout,
  Card,
  ConfirmationDialog,
  Count,
  EmptyState,
  Heading,
  IconButton,
  Modal,
  SearchField,
  Select,
  Text,
  TextField,
  type AvatarTone,
} from "@kasitek-labs/design";
import {
  ProductMark,
  productBrands,
  type Product,
} from "@kasitek-labs/design/brand";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  Globe,
  Mail,
  Trash2,
  UserPlus,
  Users,
  X,
} from "@kasitek-labs/design/icons";
import "../people-templates.css";

interface PeopleTemplateProps {
  product: Product;
  workspaceName: string;
}

type Role = "Admin" | "Member" | "Viewer";
type RoleFilter = "all" | Role;

const ROLE_OPTIONS: readonly { value: Role; label: string }[] = [
  { value: "Admin", label: "Admin" },
  { value: "Member", label: "Member" },
  { value: "Viewer", label: "Viewer" },
];

const ROLE_FILTER_OPTIONS: readonly { value: RoleFilter; label: string }[] = [
  { value: "all", label: "All roles" },
  { value: "Admin", label: "Admin" },
  { value: "Member", label: "Member" },
  { value: "Viewer", label: "Viewer" },
];

const REGIONS = [
  { value: "af-south-1", label: "Africa (Johannesburg)" },
  { value: "eu-west-1", label: "Europe (Frankfurt)" },
  { value: "us-east-1", label: "United States (Virginia)" },
] as const;

type Region = (typeof REGIONS)[number]["value"];

const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "app",
  "new",
  "settings",
  "support",
  "www",
]);

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
    .replace(/-+$/g, "");
}

function productNameOf(product: Product) {
  return productBrands.find((brand) => brand.id === product)?.name ?? product;
}

function nameFromEmail(email: string) {
  const local = email.split("@")[0] ?? "";
  const words = local.replace(/[._-]+/g, " ").trim();
  return words || email;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/* ------------------------------- Onboarding ------------------------------- */

type OnboardingStep = "workspace" | "invites" | "done";

interface OnboardingInvite {
  id: string;
  email: string;
  role: Role;
}

interface WorkspaceErrors {
  name?: string;
  slug?: string;
}

const onboardingSteps: readonly {
  id: "workspace" | "invites";
  label: string;
}[] = [
  { id: "workspace", label: "Workspace" },
  { id: "invites", label: "Invites" },
];

export function OnboardingTemplate({
  product,
  workspaceName,
}: PeopleTemplateProps) {
  const initialName = workspaceName.trim() || "Workspace";
  const productName = productNameOf(product);

  const [step, setStep] = useState<OnboardingStep>("workspace");
  const [workspace, setWorkspace] = useState(initialName);
  const [slug, setSlug] = useState(() => slugify(initialName));
  const [slugTouched, setSlugTouched] = useState(false);
  const [region, setRegion] = useState<Region>("af-south-1");
  const [errors, setErrors] = useState<WorkspaceErrors>({});

  const [invites, setInvites] = useState<OnboardingInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("Member");
  const [inviteError, setInviteError] = useState<string | undefined>();
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  const [finishing, setFinishing] = useState(false);
  const [opened, setOpened] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const inviteSeq = useRef(1);
  const inviteEmailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusHeading.current)
      headingRef.current?.focus({ preventScroll: true });
    focusHeading.current = false;
  }, [step]);

  useEffect(() => {
    if (!finishing) return;
    const id = window.setTimeout(() => {
      setFinishing(false);
      setOpened(false);
      focusHeading.current = true;
      setStep("done");
    }, 450);
    return () => window.clearTimeout(id);
  }, [finishing]);

  function clearWorkspaceError(field: keyof WorkspaceErrors) {
    setErrors((previous) =>
      previous[field] ? { ...previous, [field]: undefined } : previous,
    );
  }

  function changeWorkspaceName(value: string) {
    setWorkspace(value);
    if (!slugTouched) setSlug(slugify(value));
    clearWorkspaceError("name");
  }

  function changeSlug(value: string) {
    setSlugTouched(true);
    setSlug(value);
    clearWorkspaceError("slug");
  }

  function submitWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (finishing) return;
    const nextErrors: WorkspaceErrors = {};
    const name = workspace.trim();
    const address = slug.trim();
    if (!name) nextErrors.name = "Enter a workspace name.";
    else if (name.length > 48) nextErrors.name = "Use 48 characters or fewer.";
    if (!address) nextErrors.slug = "Enter a workspace address.";
    else if (
      address.length < 3 ||
      address.length > 32 ||
      !SLUG_PATTERN.test(address)
    )
      nextErrors.slug = "Use 3 to 32 lowercase letters, numbers and hyphens.";
    else if (RESERVED_SLUGS.has(address))
      nextErrors.slug = "That address is reserved.";
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.slug) return;
    setWorkspace(name);
    setSlug(address);
    focusHeading.current = true;
    setStep("invites");
  }

  function addInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (finishing) return;
    const email = inviteEmail.trim().toLowerCase();
    if (!validEmail(email)) {
      setInviteError("Enter a valid work email.");
      return;
    }
    if (invites.some((invite) => invite.email === email)) {
      setInviteError("This email is already on the invite list.");
      return;
    }
    setInvites((previous) => [
      ...previous,
      {
        id: `onboarding-invite-${inviteSeq.current++}`,
        email,
        role: inviteRole,
      },
    ]);
    setInviteEmail("");
    setInviteError(undefined);
    setInviteFeedback(`Added ${email} as ${inviteRole}.`);
  }

  function removeInvite(id: string) {
    const target = invites.find((invite) => invite.id === id);
    setInvites((previous) => previous.filter((invite) => invite.id !== id));
    setInviteFeedback(target ? `Removed ${target.email}.` : null);
    inviteEmailRef.current?.focus({ preventScroll: true });
  }

  function goBack() {
    if (finishing) return;
    setInviteError(undefined);
    setInviteFeedback(null);
    focusHeading.current = true;
    setStep("workspace");
  }

  function finishSetup() {
    if (finishing) return;
    setFinishing(true);
  }

  function resetSetup() {
    const name = workspaceName.trim() || "Workspace";
    setWorkspace(name);
    setSlug(slugify(name));
    setSlugTouched(false);
    setRegion("af-south-1");
    setErrors({});
    setInvites([]);
    setInviteEmail("");
    setInviteRole("Member");
    setInviteError(undefined);
    setInviteFeedback(null);
    setFinishing(false);
    setOpened(false);
    inviteSeq.current = 1;
    focusHeading.current = true;
    setStep("workspace");
  }

  const stepIndex = step === "invites" ? 2 : 1;
  const inviteCount = invites.length;
  const finishLabel =
    inviteCount > 0 ? `Send ${plural(inviteCount, "invite")}` : "Finish setup";
  const regionLabel =
    REGIONS.find((item) => item.value === region)?.label ?? region;
  const finalWorkspace = workspace.trim() || "Workspace";
  const finalSlug = slug.trim() || "workspace";

  return (
    <div className="pt-onboarding">
      <div className="pt-onboard-shell">
        <header className="pt-onboard-bar">
          <div className="pt-brandline">
            <ProductMark product={product} size={26} />
            <span className="pt-brand-copy">
              <strong>{productName}</strong>
              <span>Workspace setup</span>
            </span>
          </div>
          {step !== "done" ? (
            <span className="pt-step-count">Step {stepIndex} of 2</span>
          ) : (
            <Badge tone="success">Ready</Badge>
          )}
        </header>

        {step !== "done" ? (
          <ol className="pt-steps" aria-label="Setup progress">
            {onboardingSteps.map((item) => {
              const current = step === item.id;
              const complete = item.id === "workspace" && step === "invites";
              return (
                <li
                  key={item.id}
                  className="pt-step"
                  aria-current={current ? "step" : undefined}
                  data-state={
                    complete ? "done" : current ? "current" : "upcoming"
                  }
                >
                  <span className="pt-step-dot" aria-hidden="true">
                    {complete ? (
                      <Check size={12} />
                    ) : item.id === "workspace" ? (
                      1
                    ) : (
                      2
                    )}
                  </span>
                  <span className="pt-step-label">{item.label}</span>
                </li>
              );
            })}
          </ol>
        ) : null}

        <Card className="pt-onboard-card">
          {step === "done" ? (
            <div className="pt-onboard-done">
              <span className="pt-done-mark" aria-hidden="true">
                <CircleCheck size={26} />
              </span>
              <div className="pt-done-copy">
                <Heading ref={headingRef} level={2} size="xl" tabIndex={-1}>
                  {finalWorkspace} is ready
                </Heading>
                <p className="pt-muted">
                  Review the details, then open the workspace.
                </p>
              </div>
              <dl className="pt-summary">
                <div>
                  <dt>Workspace</dt>
                  <dd>{finalWorkspace}</dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>
                    {product}.example/{finalSlug}
                  </dd>
                </div>
                <div>
                  <dt>Data region</dt>
                  <dd>{regionLabel}</dd>
                </div>
                <div>
                  <dt>Invites</dt>
                  <dd>
                    {inviteCount > 0
                      ? `${plural(inviteCount, "invite")} queued`
                      : "No invites queued"}
                  </dd>
                </div>
              </dl>
              {opened ? (
                <Callout tone="success" role="status">
                  Opened {finalWorkspace} in preview.
                </Callout>
              ) : null}
              <div className="pt-actions pt-actions-between">
                <Button
                  variant="ghost"
                  className="pt-action"
                  onClick={resetSetup}
                >
                  Set up another workspace
                </Button>
                <Button
                  variant="primary"
                  className="pt-action"
                  onClick={() => setOpened(true)}
                >
                  Open workspace
                </Button>
              </div>
            </div>
          ) : step === "workspace" ? (
            <form className="pt-form" noValidate onSubmit={submitWorkspace}>
              <div className="pt-form-head">
                <Heading ref={headingRef} level={2} size="xl" tabIndex={-1}>
                  Set up your workspace
                </Heading>
                <p className="pt-muted">
                  Name your workspace and choose its address.
                </p>
              </div>
              <div className="pt-fields">
                <TextField
                  label="Workspace name"
                  autoComplete="organization"
                  value={workspace}
                  error={errors.name}
                  maxLength={48}
                  disabled={finishing}
                  onChange={(event) => changeWorkspaceName(event.target.value)}
                />
                <div className="pt-field-stack">
                  <TextField
                    label="Workspace address"
                    autoComplete="off"
                    spellCheck={false}
                    value={slug}
                    error={errors.slug}
                    hint="Lowercase letters, numbers and single hyphens."
                    maxLength={32}
                    disabled={finishing}
                    onChange={(event) => changeSlug(event.target.value)}
                  />
                  <div className="pt-url-preview">
                    <Globe size={14} aria-hidden />
                    <span>
                      {product}.example/
                      <strong>{slug.trim() || "your-workspace"}</strong>
                    </span>
                  </div>
                </div>
                <Select<Region>
                  label="Data region"
                  options={REGIONS}
                  value={region}
                  disabled={finishing}
                  onChange={setRegion}
                />
              </div>
              <div className="pt-actions">
                <Button type="submit" variant="primary" className="pt-action">
                  Continue to invites
                  <ArrowRight size={15} aria-hidden />
                </Button>
              </div>
            </form>
          ) : (
            <div className="pt-form">
              <div className="pt-form-head">
                <Heading ref={headingRef} level={2} size="xl" tabIndex={-1}>
                  Invite your team
                </Heading>
                <p className="pt-muted">
                  Add work emails and choose a role for each person.
                </p>
              </div>

              <form
                className="pt-invite-row"
                noValidate
                aria-label="Add an invite"
                onSubmit={addInvite}
              >
                <TextField
                  ref={inviteEmailRef}
                  label="Email address"
                  type="email"
                  autoComplete="off"
                  value={inviteEmail}
                  error={inviteError}
                  disabled={finishing}
                  onChange={(event) => {
                    setInviteEmail(event.target.value);
                    setInviteError(undefined);
                    setInviteFeedback(null);
                  }}
                />
                <Select<Role>
                  label="Role"
                  options={ROLE_OPTIONS}
                  value={inviteRole}
                  disabled={finishing}
                  onChange={setInviteRole}
                />
                <Button
                  type="submit"
                  className="pt-invite-submit"
                  disabled={finishing}
                >
                  <UserPlus size={15} aria-hidden />
                  Add invite
                </Button>
              </form>
              <Text variant="muted" role="status" className="pt-feedback">
                {inviteFeedback ?? ""}
              </Text>

              <div className="pt-invite-panel">
                <div className="pt-invite-head">
                  <Heading level={3} size="sm">
                    Invites
                  </Heading>
                  <Count
                    value={inviteCount}
                    label={plural(inviteCount, "pending invite")}
                  />
                </div>
                {inviteCount > 0 ? (
                  <ul className="pt-invite-list" aria-label="Invites">
                    {invites.map((invite) => (
                      <li key={invite.id} className="pt-invite-item">
                        <div className="pt-invite-person">
                          <Avatar
                            name={nameFromEmail(invite.email)}
                            tone="neutral"
                            size="sm"
                            aria-hidden="true"
                          />
                          <div className="pt-invite-copy">
                            <strong>{invite.email}</strong>
                            <span className="pt-invite-role">
                              {invite.role}
                            </span>
                          </div>
                        </div>
                        <IconButton
                          size="sm"
                          label={`Remove invite for ${invite.email}`}
                          disabled={finishing}
                          onClick={() => removeInvite(invite.id)}
                        >
                          <X size={15} aria-hidden />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="pt-invite-empty">
                    <Users size={15} aria-hidden />
                    <span>No invites yet. You can add teammates later.</span>
                  </p>
                )}
              </div>

              <p className="pt-fineprint">
                No email is sent from this preview.
              </p>

              <div className="pt-actions pt-actions-between">
                <Button
                  variant="ghost"
                  className="pt-action"
                  disabled={finishing}
                  onClick={goBack}
                >
                  <ArrowLeft size={15} aria-hidden />
                  Back
                </Button>
                <Button
                  variant="primary"
                  className="pt-action"
                  loading={finishing}
                  onClick={finishSetup}
                >
                  {finishLabel}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ---------------------------------- Team ---------------------------------- */

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  owner?: boolean;
  tone: AvatarTone;
}

interface TeamInvite {
  id: string;
  email: string;
  role: Role;
}

const initialMembers: TeamMember[] = [
  {
    id: "member-1",
    name: "Alex Mokoena",
    email: "alex@northstar.example",
    role: "Admin",
    owner: true,
    tone: "accent",
  },
  {
    id: "member-2",
    name: "Naledi Dlamini",
    email: "naledi@northstar.example",
    role: "Admin",
    tone: "p1",
  },
  {
    id: "member-3",
    name: "Tomas Ferreira",
    email: "tomas@northstar.example",
    role: "Member",
    tone: "p2",
  },
  {
    id: "member-4",
    name: "Priya Naidoo",
    email: "priya@northstar.example",
    role: "Member",
    tone: "p3",
  },
  {
    id: "member-5",
    name: "Jonas Weber",
    email: "jonas@northstar.example",
    role: "Member",
    tone: "p4",
  },
  {
    id: "member-6",
    name: "Lerato Khumalo",
    email: "lerato@northstar.example",
    role: "Viewer",
    tone: "neutral",
  },
  {
    id: "member-7",
    name: "Sofia Almeida",
    email: "sofia@northstar.example",
    role: "Viewer",
    tone: "p1",
  },
];

const initialTeamInvites: TeamInvite[] = [
  { id: "team-invite-1", email: "thabo@northstar.example", role: "Member" },
];

type PendingConfirmation =
  | { kind: "remove"; memberId: string; name: string }
  | { kind: "revoke"; inviteId: string; email: string };

function confirmationCopy(action: PendingConfirmation, workspaceName: string) {
  if (action.kind === "remove") {
    return {
      title: `Remove ${action.name}?`,
      description: `${action.name} will lose access to ${workspaceName} immediately.`,
      confirmLabel: "Remove member",
    };
  }
  return {
    title: `Revoke invite for ${action.email}?`,
    description: `${action.email} will no longer be able to join ${workspaceName}.`,
    confirmLabel: "Revoke invite",
  };
}

export function TeamTemplate({ product, workspaceName }: PeopleTemplateProps) {
  const inviteFormId = useId();
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [invites, setInvites] = useState<TeamInvite[]>(initialTeamInvites);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [status, setStatus] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("Member");
  const [inviteError, setInviteError] = useState<string | undefined>();
  const [confirm, setConfirm] = useState<PendingConfirmation | null>(null);
  const inviteSeq = useRef(2);

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return members.filter((member) => {
      const matchesRole = roleFilter === "all" || member.role === roleFilter;
      const haystack =
        `${member.name} ${member.email} ${member.role}`.toLowerCase();
      return matchesRole && (!query || haystack.includes(query));
    });
  }, [members, roleFilter, search]);

  const confirmDetails = confirm
    ? confirmationCopy(confirm, workspaceName)
    : null;

  const memberSummary = [workspaceName, plural(members.length, "member")];
  if (invites.length > 0)
    memberSummary.push(plural(invites.length, "pending invite"));

  function openInvite() {
    setInviteEmail("");
    setInviteRole("Member");
    setInviteError(undefined);
    setInviteOpen(true);
  }

  function closeInvite() {
    setInviteOpen(false);
    setInviteError(undefined);
  }

  function submitInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!validEmail(email)) {
      setInviteError("Enter a valid work email.");
      return;
    }
    if (members.some((member) => member.email.toLowerCase() === email)) {
      setInviteError("This person is already in the workspace.");
      return;
    }
    if (invites.some((invite) => invite.email.toLowerCase() === email)) {
      setInviteError("This email already has a pending invite.");
      return;
    }
    setInvites((previous) => [
      ...previous,
      { id: `team-invite-${inviteSeq.current++}`, email, role: inviteRole },
    ]);
    setStatus(`Invited ${email} as ${inviteRole}.`);
    closeInvite();
  }

  function changeRole(memberId: string, role: Role) {
    const member = members.find((item) => item.id === memberId);
    if (!member || member.owner) return;
    setMembers((previous) =>
      previous.map((item) => (item.id === memberId ? { ...item, role } : item)),
    );
    setStatus(`Changed ${member.name}'s role to ${role}.`);
  }

  function confirmPending() {
    if (!confirm) return;
    if (confirm.kind === "remove") {
      setMembers((previous) =>
        previous.filter((member) => member.id !== confirm.memberId),
      );
      setStatus(`Removed ${confirm.name}.`);
    } else {
      setInvites((previous) =>
        previous.filter((invite) => invite.id !== confirm.inviteId),
      );
      setStatus(`Revoked invite for ${confirm.email}.`);
    }
    setConfirm(null);
  }

  function clearFilters() {
    setSearch("");
    setRoleFilter("all");
  }

  return (
    <div className="pt-team">
      <header className="pt-team-bar">
        <div className="pt-team-brand">
          <ProductMark product={product} size={20} />
          <span>{workspaceName}</span>
          <span className="pt-team-sep" aria-hidden="true">
            /
          </span>
          <strong>Team</strong>
        </div>
        <Button
          variant="primary"
          className="pt-team-invite"
          onClick={openInvite}
        >
          <UserPlus size={15} aria-hidden />
          Invite member
        </Button>
      </header>

      <div className="pt-team-body">
        <div className="pt-team-intro">
          <Heading level={2} size="lg">
            Team
          </Heading>
          <p className="pt-muted">{memberSummary.join(" · ")}</p>
        </div>

        <Card className="pt-team-toolbar">
          <div className="pt-team-search">
            <SearchField
              label="Search members"
              placeholder="Name, email or role"
              value={search}
              onChange={setSearch}
            />
          </div>
          <div className="pt-team-filter">
            <Select<RoleFilter>
              label="Filter by role"
              options={ROLE_FILTER_OPTIONS}
              value={roleFilter}
              onChange={setRoleFilter}
            />
          </div>
        </Card>

        {status ? (
          <Callout tone="success" role="status">
            {status}
          </Callout>
        ) : null}

        <Card className="pt-team-card pt-team-list-card">
          <div className="pt-list-head">
            <Heading level={3} size="sm">
              Members
            </Heading>
            <Text variant="muted" className="pt-count-text">
              {filteredMembers.length} of {members.length}
            </Text>
          </div>

          {filteredMembers.length === 0 ? (
            <EmptyState
              icon={<Users size={18} aria-hidden />}
              tone="neutral"
              headingLevel={4}
              title="No members found"
              description="Try a different name, email or role."
              actions={
                <Button size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <ul className="pt-member-list" aria-label="Members">
              {filteredMembers.map((member) => (
                <li key={member.id} className="pt-member">
                  <div className="pt-member-who">
                    <Avatar name={member.name} tone={member.tone} size="md" />
                    <div className="pt-member-copy">
                      <div className="pt-member-name">
                        <strong>{member.name}</strong>
                        {member.owner ? <Badge tone="info">Owner</Badge> : null}
                      </div>
                      <span className="pt-member-email">{member.email}</span>
                    </div>
                  </div>
                  <div className="pt-member-actions">
                    {member.owner ? (
                      <span className="pt-owner-role">Admin</span>
                    ) : (
                      <>
                        <Select<Role>
                          className="pt-role-select"
                          size="sm"
                          aria-label={`Role for ${member.name}`}
                          options={ROLE_OPTIONS}
                          value={member.role}
                          onChange={(next) => changeRole(member.id, next)}
                        />
                        <IconButton
                          size="sm"
                          label={`Remove ${member.name}`}
                          onClick={() =>
                            setConfirm({
                              kind: "remove",
                              memberId: member.id,
                              name: member.name,
                            })
                          }
                        >
                          <Trash2 size={15} aria-hidden />
                        </IconButton>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="pt-team-card pt-invites-card">
          <div className="pt-list-head">
            <Heading level={3} size="sm">
              Pending invites
            </Heading>
            <Count
              value={invites.length}
              label={plural(invites.length, "pending invite")}
            />
          </div>
          {invites.length === 0 ? (
            <p className="pt-invite-empty">
              <Mail size={15} aria-hidden />
              <span>
                No pending invites. Invite a teammate when you are ready.
              </span>
            </p>
          ) : (
            <ul className="pt-invite-list" aria-label="Pending invites">
              {invites.map((invite) => (
                <li key={invite.id} className="pt-invite-item">
                  <div className="pt-invite-person">
                    <Avatar
                      name={nameFromEmail(invite.email)}
                      tone="neutral"
                      size="sm"
                      aria-hidden="true"
                    />
                    <div className="pt-invite-copy">
                      <strong>{invite.email}</strong>
                      <span className="pt-invite-meta">
                        <Badge>{invite.role}</Badge>
                        <span className="pt-invite-status">Invited</span>
                      </span>
                    </div>
                  </div>
                  <IconButton
                    size="sm"
                    label={`Revoke invite for ${invite.email}`}
                    onClick={() =>
                      setConfirm({
                        kind: "revoke",
                        inviteId: invite.id,
                        email: invite.email,
                      })
                    }
                  >
                    <X size={15} aria-hidden />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal
        title="Invite member"
        open={inviteOpen}
        onClose={closeInvite}
        footer={
          <>
            <Button onClick={closeInvite}>Cancel</Button>
            <Button type="submit" form={inviteFormId} variant="primary">
              Send invite
            </Button>
          </>
        }
      >
        <form
          id={inviteFormId}
          className="pt-form"
          noValidate
          onSubmit={submitInvite}
        >
          <p className="pt-muted">Send an invite to join {workspaceName}.</p>
          <TextField
            label="Work email"
            type="email"
            autoComplete="off"
            data-autofocus
            value={inviteEmail}
            error={inviteError}
            onChange={(event) => {
              setInviteEmail(event.target.value);
              setInviteError(undefined);
            }}
          />
          <Select<Role>
            label="Role"
            options={ROLE_OPTIONS}
            value={inviteRole}
            onChange={setInviteRole}
          />
        </form>
      </Modal>

      <ConfirmationDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={confirmPending}
        tone="danger"
        initialFocus="cancel"
        title={confirmDetails?.title ?? "Confirm change"}
        description={confirmDetails?.description}
        confirmLabel={confirmDetails?.confirmLabel ?? "Confirm"}
      />
    </div>
  );
}
