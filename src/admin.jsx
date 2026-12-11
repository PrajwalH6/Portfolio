import React, { useEffect, useRef, useState } from "react";
import Archive from "lucide-react/dist/esm/icons/archive.js";
import ArrowUpRight from "lucide-react/dist/esm/icons/arrow-up-right.js";
import Code2 from "lucide-react/dist/esm/icons/code-xml.js";
import FileText from "lucide-react/dist/esm/icons/file-text.js";
import FolderOpen from "lucide-react/dist/esm/icons/folder-open.js";
import House from "lucide-react/dist/esm/icons/house.js";
import LayoutGrid from "lucide-react/dist/esm/icons/layout-grid.js";
import LogOut from "lucide-react/dist/esm/icons/log-out.js";
import Menu from "lucide-react/dist/esm/icons/menu.js";
import Settings from "lucide-react/dist/esm/icons/settings.js";
import Upload from "lucide-react/dist/esm/icons/upload.js";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  fields,
  sections,
  specs,
  singleton,
  title,
} from "../shared/catalog.js";
import { Portfolio } from "./portfolio.jsx";
import { BulkSkillForm, SkillFields } from "./admin-skills.jsx";
import { SkillIcon } from "./skills.jsx";
import { ProjectFields, projectValues } from "./admin-projects.jsx";
import { CertificateCard } from "./certificates.jsx";
const endpoint = "/api/admin/";
const local = import.meta.env.DEV;
const asset = (path) =>
  endpoint + "media/file?path=" + encodeURIComponent(path);
const empty = {};
async function request(path, method = "GET", data, csrf) {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: data
      ? {
          "Content-Type": "application/json",
          ...(csrf && { "X-CSRF-Token": csrf }),
        }
      : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
}
function useLoad(path, revision = 0) {
  const [state, set] = useState({ loading: true });
  useEffect(() => {
    let active = true;
    set({ loading: true });
    request(path).then(
      (data) => {
        if (active) set({ data });
      },
      (error) => {
        if (active) set({ error: error.message });
      },
    );
    return () => {
      active = false;
    };
  }, [path, revision]);
  return state;
}
function Feedback({ error, notice }) {
  return (
    <>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
    </>
  );
}
function Loading({ state, retry }) {
  return state.error ? (
    <>
      <Feedback error={state.error} />
      {retry && (
        <button className="button ghost" onClick={retry}>
          Retry
        </button>
      )}
    </>
  ) : (
    <p role="status" className="notice">
      Loading portfolio content…
    </p>
  );
}
function Confirmation({ action, close, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="confirmation-title" onCancel={close}>
      <h2 id="confirmation-title">{action.title}</h2>
      <p>{action.description}</p>
      <div className="actions">
        <button className="button ghost" onClick={close} autoFocus>
          Cancel
        </button>
        <button
          className={"button " + (action.danger ? "danger" : "")}
          disabled={busy}
          onClick={() => {
            close();
            action.run();
          }}
        >
          Confirm
        </button>
      </div>
    </dialog>
  );
}
function useMutation(csrf, onSuccess) {
  const pending = useRef(false),
    [state, set] = useState({ busy: false, error: "", notice: "" });
  async function run(path, method, data, notice, complete) {
    if (pending.current) return;
    pending.current = true;
    set({ busy: true, error: "", notice: "" });
    try {
      const result = await request(endpoint + path, method, data, csrf);
      complete?.(result);
      onSuccess?.();
      set({ busy: false, error: "", notice });
    } catch (error) {
      set({ busy: false, error: error.message, notice: "" });
    } finally {
      pending.current = false;
    }
  }
  return { ...state, run };
}
function Input({ spec, value, update, files }) {
  const { name, type } = spec;
  const media = type === "media" || type === "mediaList";
  if (type === "bool")
    return (
      <label className="check">
        <input
          type="checkbox"
          checked={value ?? false}
          onChange={(event) => update(name, event.target.checked)}
        />
        {title(name)}
      </label>
    );
  if (media)
    return (
      <label className="field">
        {title(name)}
        <select
          multiple={type === "mediaList"}
          value={value ?? (type === "mediaList" ? [] : "")}
          onChange={(event) =>
            update(
              name,
              type === "mediaList"
                ? Array.from(
                    event.target.selectedOptions,
                    (option) => option.value,
                  )
                : event.target.value,
            )
          }
        >
          {type === "media" && <option value="">No file selected</option>}
          {files.map(({ path }) => (
            <option key={path} value={path}>
              {path.replace("content/media/", "")}
            </option>
          ))}
        </select>
        <small>
          Upload files in Media. Hold Ctrl or Command to select multiple files.
        </small>
      </label>
    );
  if (["text", "list"].includes(type))
    return (
      <label className="field">
        {title(name)}
        <textarea
          value={value ?? ""}
          onChange={(event) => update(name, event.target.value)}
        />
        {type === "list" && <small>One entry per line.</small>}
      </label>
    );
  return (
    <label className="field">
      {title(name)}
      <input
        type={["url", "email", "date"].includes(type) ? type : "text"}
        value={value ?? ""}
        onChange={(event) => update(name, event.target.value)}
      />
    </label>
  );
}
function displayName(row) {
  return (
    row.title ||
    row.name ||
    row.role ||
    row.company ||
    row.institution ||
    row.platform ||
    row.siteTitle ||
    row.version ||
    "Record"
  );
}
function Editor({ section, csrf }) {
  const [rev, setRev] = useState(0),
    [original, setOriginal] = useState(null),
    [form, setForm] = useState(null),
    [dirty, setDirty] = useState(false),
    [confirm, setConfirm] = useState(null),
    [selected, setSelected] = useState([]),
    [bulk, setBulk] = useState(false),
    [dragging, setDragging] = useState(null),
    [certificatePreview, setCertificatePreview] = useState(false),
    [uploadingCertificate, setUploadingCertificate] = useState(false),
    [certificateError, setCertificateError] = useState("");
  const skills = section === "skills";
  const projects = section === "projects";
  const certifications = section === "certifications";
  const refresh = () => setRev((value) => value + 1);
  const state = useLoad(endpoint + "content/" + section, rev);
  const media = useLoad(endpoint + "media", rev);
  const mutation = useMutation(csrf, refresh);
  useEffect(() => {
    if (!dirty) return;
    const prevent = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", prevent);
    const guard = (event) => {
      if (
        event.target.closest?.("a[data-admin-route]") &&
        !window.confirm("Discard unsaved changes?")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", prevent);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty]);
  if (!state.data)
    return (
      <>
        <h1>{title(section)}</h1>
        <Feedback {...mutation} />
        <Loading state={state} retry={refresh} />
      </>
    );
  const { head, drafts, published } = state.data;
  const records = [
    ...new Map([...published, ...drafts].map((row) => [row.id, row])).values(),
  ].sort((a, b) => a.order - b.order);
  function edit(row) {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    setBulk(false);
    setOriginal(row || null);
    setCertificatePreview(false);
    setCertificateError("");
    setDirty(false);
    const next = {
      order:
        row?.order ??
        (projects
          ? Math.min(9999, (records.at(-1)?.order ?? -1) + 1)
          : records.length),
      visible: row?.visible ?? true,
    };
    for (const { name, type } of specs[section])
      if (row?.[name] !== undefined)
        next[name] = type === "list" ? row[name].join("\n") : row[name];
    setForm(next);
  }
  async function uploadCertificate(event) {
    const input = event.currentTarget;
    const file = input.files[0];
    input.value = "";
    if (!file || uploadingCertificate || mutation.busy) return;
    if (file.size > 3_000_000) {
      setCertificateError("Choose a PDF under 3 MB.");
      return;
    }
    setCertificateError("");
    setUploadingCertificate(true);
    try {
      const { certificateThumbnail, fileBase64 } =
        await import("./certificate-pdf.js");
      const [thumbnail, pdf] = await Promise.all([
        certificateThumbnail(file),
        fileBase64(file),
      ]);
      const savedPdf = await request(
        endpoint + "media/upload",
        "POST",
        { head, mime: "application/pdf", base64: pdf },
        csrf,
      );
      const savedThumbnail = await request(
        endpoint + "media/upload",
        "POST",
        { head: savedPdf.head, mime: "image/png", base64: thumbnail },
        csrf,
      );
      setForm(
        (current) =>
          current && {
            ...current,
            file: savedPdf.path,
            thumbnail: savedThumbnail.path,
          },
      );
      setDirty(true);
    } catch (error) {
      setCertificateError(error.message || "Could not upload the certificate.");
    } finally {
      setUploadingCertificate(false);
      refresh();
    }
  }
  function save(event) {
    event.preventDefault();
    const item = { order: Number(form.order), visible: form.visible };
    const values = projects ? projectValues(form) : form;
    for (const { name, type } of specs[section]) {
      const value = values[name];
      if (value !== undefined && value !== "")
        item[name] =
          type === "list" && typeof value === "string"
            ? value
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean)
            : value;
    }
    const path = "content/" + section + (original ? "/" + original.id : "");
    mutation.run(
      path,
      original ? "PUT" : "POST",
      { head, item },
      "Draft saved",
      () => {
        setForm(null);
        setDirty(false);
      },
    );
  }
  const canReorder = skills && !form && !bulk && !mutation.busy;
  function moveSkill(from, to) {
    if (
      !canReorder ||
      from === to ||
      from < 0 ||
      to < 0 ||
      to >= records.length
    )
      return;
    const ids = records.map(({ id }) => id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    mutation.run(
      "skills/reorder",
      "POST",
      { head, ids },
      "Skill order saved as drafts",
      ({ changed }) =>
        setSelected((previous) => [...new Set([...previous, ...changed])]),
    );
  }

  function publish() {
    const items = selected
      .filter((id) => drafts.some((row) => row.id === id))
      .map((id) => ({ section, id }));
    if (!items.length) return;
    setConfirm({
      title: "Publish selected changes?",
      description: local
        ? "The selected drafts will appear on the local public portfolio."
        : "This commits the selected drafts. The public site updates after deployment succeeds.",
      run: () =>
        mutation.run(
          "publish",
          "POST",
          { head, items },
          local
            ? "Publication committed. The local portfolio is updated."
            : "Publication committed. Check Deployments for progress.",
          () => setSelected([]),
        ),
    });
  }
  function remove(row, isDraft, isPublished) {
    setConfirm({
      title: isDraft ? "Discard this draft?" : "Remove this published record?",
      description: isDraft
        ? "The saved draft will be removed."
        : local
          ? "The record will be removed from the local public portfolio."
          : "This commits the removal and queues the production pipeline.",
      danger: true,
      run: () => {
        if (isDraft)
          mutation.run(
            "content/" + section + "/" + row.id,
            "DELETE",
            { head },
            "Draft removed",
          );
        else if (isPublished)
          mutation.run(
            "publish",
            "POST",
            { head, items: [{ section, id: row.id, remove: true }] },
            local
              ? "Removed from the local portfolio."
              : "Removal committed. Check Deployments for progress.",
          );
      },
    });
  }
  return (
    <>
      <h1>{title(section)}</h1>
      <Feedback {...mutation} />
      {media.error && <Feedback error={media.error} />}
      <div className="actions">
        {(!singleton.has(section) || !records.length) && (
          <button className="button" onClick={() => edit(null)}>
            Add {singleton.has(section) ? title(section) : "record"}
          </button>
        )}
        {skills && !bulk && (
          <button
            className="button ghost"
            onClick={() => {
              if (dirty && !window.confirm("Discard unsaved changes?")) return;
              setForm(null);
              setDirty(false);
              setBulk(true);
            }}
          >
            Add skills in bulk
          </button>
        )}
        {selected.some((id) => drafts.some((row) => row.id === id)) && (
          <button className="button" disabled={mutation.busy} onClick={publish}>
            Publish selected
          </button>
        )}
      </div>
      {skills && bulk && (
        <BulkSkillForm
          records={records}
          busy={mutation.busy}
          onChange={() => setDirty(true)}
          close={() => {
            if (dirty && !window.confirm("Discard unsaved changes?")) return;
            setBulk(false);
            setDirty(false);
          }}
          save={(data) =>
            mutation.run(
              "skills/bulk",
              "POST",
              { head, ...data },
              "Skill drafts saved",
              () => {
                setBulk(false);
                setDirty(false);
              },
            )
          }
        />
      )}
      {form && (
        <form className="card padded" onSubmit={save}>
          <h2>{original ? "Edit record" : "New record"}</h2>
          {projects ? (
            <ProjectFields
              key={original?.id || "new"}
              form={form}
              update={(changes) => {
                setForm((current) => ({ ...current, ...changes }));
                setDirty(true);
              }}
              field={(spec, update) => (
                <Input
                  spec={spec}
                  value={form[spec.name]}
                  files={(media.data?.files || []).filter(
                    ({ path }) => !path.endsWith(".pdf"),
                  )}
                  update={update}
                />
              )}
              asset={asset}
              busy={mutation.busy}
              upload={(name, mime, base64, multiple) =>
                mutation.run(
                  "media/upload",
                  "POST",
                  { head, mime, base64 },
                  "Draft upload saved",
                  ({ path }) => {
                    setForm((current) => ({
                      ...current,
                      [name]: multiple
                        ? [...(current[name] || []), path]
                        : path,
                    }));
                    setDirty(true);
                  },
                )
              }
              publication={
                <>
                  <label className="field">
                    Display order
                    <input
                      type="number"
                      min="0"
                      max="9999"
                      required
                      value={form.order}
                      onChange={(event) => {
                        setForm({ ...form, order: event.target.value });
                        setDirty(true);
                      }}
                    />
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={form.visible}
                      onChange={(event) => {
                        setForm({ ...form, visible: event.target.checked });
                        setDirty(true);
                      }}
                    />
                    Visible on portfolio
                  </label>
                </>
              }
            />
          ) : (
            <div className="form-grid">
              {skills ? (
                <SkillFields
                  key={original?.id || "new"}
                  form={form}
                  records={records}
                  update={(changes) => {
                    setForm({ ...form, ...changes });
                    setDirty(true);
                  }}
                />
              ) : (
                specs[section].map((spec) => (
                  <Input
                    key={spec.name}
                    spec={spec}
                    value={form[spec.name]}
                    files={media.data?.files || []}
                    update={(name, value) => {
                      setForm({ ...form, [name]: value });
                      setDirty(true);
                    }}
                  />
                ))
              )}
              {!skills && (
                <label className="field">
                  Display order
                  <input
                    type="number"
                    min="0"
                    max="9999"
                    required
                    value={form.order}
                    onChange={(event) => {
                      setForm({ ...form, order: event.target.value });
                      setDirty(true);
                    }}
                  />
                </label>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.visible}
                  onChange={(event) => {
                    setForm({ ...form, visible: event.target.checked });
                    setDirty(true);
                  }}
                />
                Visible on portfolio
              </label>
            </div>
          )}
          {certifications && (
            <>
              <div className="actions">
                <label className="field">
                  Upload a public-ready certificate PDF
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    disabled={uploadingCertificate || mutation.busy}
                    onChange={uploadCertificate}
                  />
                  <small>
                    The upload creates a thumbnail from the first page. Remove
                    private details from the PDF before uploading.
                  </small>
                </label>
                <button
                  type="button"
                  className="button ghost"
                  onClick={() => setCertificatePreview(!certificatePreview)}
                >
                  {certificatePreview
                    ? "Hide certificate preview"
                    : "Preview certificate"}
                </button>
              </div>
              {uploadingCertificate && (
                <p role="status">
                  Generating certificate thumbnail and uploading…
                </p>
              )}
              {certificateError && <p role="alert">{certificateError}</p>}
              {certificatePreview && (
                <CertificateCard
                  row={{
                    ...form,
                    skills:
                      typeof form.skills === "string"
                        ? form.skills
                            .split("\n")
                            .map((skill) => skill.trim())
                            .filter(Boolean)
                        : form.skills,
                    file: form.file ? asset(form.file) : undefined,
                    thumbnail: form.thumbnail
                      ? asset(form.thumbnail)
                      : undefined,
                    issuerLogo: form.issuerLogo
                      ? asset(form.issuerLogo)
                      : undefined,
                  }}
                />
              )}
            </>
          )}
          {section === "settings" && (
            <p>
              Section names for ordering and visibility: {sections.join(", ")}.
            </p>
          )}
          <div className="actions">
            <button
              className="button"
              disabled={mutation.busy || uploadingCertificate}
            >
              Save draft
            </button>
            <button
              type="button"
              className="button ghost"
              onClick={() => {
                if (!dirty || window.confirm("Discard unsaved changes?")) {
                  setForm(null);
                  setDirty(false);
                }
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {!records.length && <p className="notice">No records yet.</p>}
      <div className="rows">
        {records.map((row, index) => {
          const isDraft = drafts.some((item) => item.id === row.id),
            isPublished = published.some((item) => item.id === row.id);
          return (
            <article
              className={"card row" + (skills ? " skill-admin-row" : "")}
              key={row.id}
              data-dragging={skills && dragging === row.id ? "true" : undefined}
              onDragOver={
                canReorder
                  ? (event) => {
                      if (dragging && dragging !== row.id)
                        event.preventDefault();
                    }
                  : undefined
              }
              onDrop={
                canReorder
                  ? (event) => {
                      event.preventDefault();
                      moveSkill(
                        records.findIndex(({ id }) => id === dragging),
                        index,
                      );
                      setDragging(null);
                    }
                  : undefined
              }
            >
              <div>
                {isDraft && (
                  <label>
                    <input
                      type="checkbox"
                      aria-label={"Select " + displayName(row)}
                      checked={selected.includes(row.id)}
                      onChange={(event) =>
                        setSelected(
                          event.target.checked
                            ? [...selected, row.id]
                            : selected.filter((id) => id !== row.id),
                        )
                      }
                    />{" "}
                  </label>
                )}
                {skills && <SkillIcon name={row.name} preview />}
                <strong>{displayName(row)}</strong>
                <p className="small">
                  {[
                    isDraft ? "Draft" : "",
                    isPublished ? "Published" : "",
                    row.visible ? "Visible" : "Hidden",
                    "Order " + row.order,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="actions">
                {skills && (
                  <>
                    <span
                      className="skill-drag-handle"
                      draggable={canReorder}
                      title={"Drag to reorder " + row.name}
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", row.id);
                        setDragging(row.id);
                      }}
                      onDragEnd={() => setDragging(null)}
                    >
                      <span aria-hidden="true">⠿</span>
                    </span>
                    <button
                      type="button"
                      className="button ghost"
                      aria-label={"Move " + row.name + " up"}
                      disabled={!canReorder || index === 0}
                      onClick={() => moveSkill(index, index - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="button ghost"
                      aria-label={"Move " + row.name + " down"}
                      disabled={!canReorder || index === records.length - 1}
                      onClick={() => moveSkill(index, index + 1)}
                    >
                      ↓
                    </button>
                  </>
                )}
                <button className="button ghost" onClick={() => edit(row)}>
                  Edit
                </button>
                <button
                  className="button ghost"
                  onClick={() => remove(row, isDraft, isPublished)}
                >
                  {isDraft ? "Discard draft" : "Remove"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {confirm && (
        <Confirmation
          action={confirm}
          close={() => setConfirm(null)}
          busy={mutation.busy}
        />
      )}
    </>
  );
}
function Dashboard() {
  const [revision, setRevision] = useState(0),
    [preview, setPreview] = useState(false);
  const state = useLoad(endpoint + "overview", revision);
  if (!state.data)
    return (
      <>
        <h1>Dashboard</h1>
        <Loading state={state} retry={() => setRevision(revision + 1)} />
      </>
    );
  const { drafts, published, history } = state.data;
  const count = (document) =>
    Object.values(document).reduce((sum, rows) => sum + rows.length, 0);
  const snapshot = Object.fromEntries(
    sections.map((section) => {
      const all = [
        ...new Map(
          [...(published[section] || []), ...(drafts[section] || [])].map(
            (row) => [row.id, row],
          ),
        ).values(),
      ].sort((a, b) => a.order - b.order);
      return [
        section,
        all
          .filter((row) => row.visible)
          .map((row) => {
            const result = { ...row };
            for (const { name, type } of specs[section])
              if (result[name]) {
                if (type === "media") result[name] = asset(result[name]);
                if (type === "mediaList")
                  result[name] = result[name].map(asset);
              }
            return result;
          }),
      ];
    }),
  );
  const settings = snapshot.settings[0] || {};
  for (const section of settings.hiddenSections || []) snapshot[section] = [];
  if (snapshot.profile[0] && !settings.showLocation)
    delete snapshot.profile[0].location;
  if (snapshot.settings[0] && !settings.showPhone)
    delete snapshot.settings[0].phone;
  return (
    <>
      <h1>Dashboard</h1>
      <div className="cards">
        {[
          ["Draft records", count(drafts)],
          ["Published records", count(published)],
        ].map(([label, value]) => (
          <div key={label} className="card padded">
            <span className="muted">{label}</span>
            <p className="stat">{value}</p>
          </div>
        ))}
        <Link className="card padded" to="/admin/deployments" data-admin-route>
          Deployment status <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="actions">
        <Link className="button" to="/admin/projects" data-admin-route>
          Manage projects
        </Link>
        <Link className="button ghost" to="/admin/profile" data-admin-route>
          Edit profile
        </Link>
        <button className="button ghost" onClick={() => setPreview(!preview)}>
          {preview ? "Close draft preview" : "Preview saved drafts"}
        </button>
        <a className="button ghost" href="/" target="_blank" rel="noreferrer">
          Open live portfolio
        </a>
      </div>
      {preview && (
        <div className="draft-preview">
          <Portfolio content={snapshot} preview />
        </div>
      )}
      <h2>Recent content updates</h2>
      {history.length ? (
        <ul>
          {history.slice(0, 8).map((item) => (
            <li key={item.sha}>
              {item.message}{" "}
              <span className="muted small">{item.date?.slice(0, 10)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No updates yet.</p>
      )}
    </>
  );
}
function Media({ csrf }) {
  const [rev, setRev] = useState(0),
    [replace, setReplace] = useState(""),
    [preview, setPreview] = useState(""),
    [confirm, setConfirm] = useState(null),
    [error, setError] = useState("");
  const refresh = () => setRev((value) => value + 1);
  const state = useLoad(endpoint + "media", rev),
    mutation = useMutation(csrf, refresh);
  async function upload(file) {
    if (!file || !state.data || mutation.busy) return;
    setError("");
    if (file.size > 3_000_000) {
      setError("Choose a file under 3 MB");
      return;
    }
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }).catch(() => null);
    if (!base64) {
      setError("Could not read that file");
      return;
    }
    mutation.run(
      "media/upload",
      "POST",
      {
        head: state.data.head,
        mime: file.type,
        base64,
        replace: replace || undefined,
      },
      "Draft upload saved",
      () => setReplace(""),
    );
  }
  return (
    <>
      <h1>Media</h1>
      <Feedback {...mutation} error={error || mutation.error} />
      {!state.data ? (
        <Loading state={state} retry={refresh} />
      ) : (
        <>
          <p>
            Upload JPEG, PNG, WebP or PDF up to 3 MB. Deleted files may remain
            in publication history. Upload only files you intend to use in the
            portfolio.
          </p>
          <label
            className="drop"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              upload(event.dataTransfer.files[0]);
            }}
          >
            {replace ? "Select replacement file" : "Drop a file or browse"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={mutation.busy}
              onChange={(event) => {
                upload(event.target.files[0]);
                event.target.value = "";
              }}
            />
          </label>
          {replace && (
            <button className="button ghost" onClick={() => setReplace("")}>
              Cancel replacement
            </button>
          )}
          {preview && (
            <div className="card padded">
              {preview.endsWith(".pdf") ? (
                <a href={asset(preview)}>Download PDF preview</a>
              ) : (
                <img
                  className="admin-image"
                  src={asset(preview)}
                  alt="Selected media preview"
                />
              )}
              <button className="button ghost" onClick={() => setPreview("")}>
                Close preview
              </button>
            </div>
          )}
          <h2>Repository files</h2>
          {!state.data.files.length && <p>No media uploaded.</p>}
          <div className="rows">
            {state.data.files.map((file) => (
              <article className="card row" key={file.path}>
                <div>
                  <strong className="small">
                    {file.path.split("/").pop()}
                  </strong>
                  <p className="small">
                    {file.usage.length} references ·{" "}
                    {Math.ceil(file.size / 1024)} KB ·{" "}
                    {file.path.includes("/drafts/") ? "Draft" : "Published"}
                  </p>
                </div>
                <div className="actions">
                  <button
                    className="button ghost"
                    onClick={() => setPreview(file.path)}
                  >
                    Preview
                  </button>
                  {file.path.includes("/drafts/") && (
                    <button
                      className="button ghost"
                      onClick={() => setReplace(file.path)}
                    >
                      Replace
                    </button>
                  )}
                  <button
                    className="button ghost"
                    disabled={file.usage.length > 0}
                    onClick={() =>
                      setConfirm({
                        title: "Delete this file?",
                        description:
                          "The file may remain in publication history.",
                        danger: true,
                        run: () =>
                          mutation.run(
                            "media/file",
                            "DELETE",
                            { head: state.data.head, path: file.path },
                            "File deleted",
                            () => {
                              if (preview === file.path) setPreview("");
                            },
                          ),
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      {confirm && (
        <Confirmation
          action={confirm}
          close={() => setConfirm(null)}
          busy={mutation.busy}
        />
      )}
    </>
  );
}
function Deployments({ csrf }) {
  const [rev, setRev] = useState(0),
    [confirm, setConfirm] = useState(null);
  const refresh = () => setRev((value) => value + 1);
  const runs = useLoad(endpoint + "deployments", rev),
    history = useLoad(endpoint + "history", rev),
    overview = useLoad(endpoint + "overview", rev);
  const mutation = useMutation(csrf, refresh);
  return (
    <>
      <h1>Deployments</h1>
      <Feedback {...mutation} />
      <button className="button ghost" onClick={refresh}>
        Refresh status
      </button>
      <h2>Production workflow runs</h2>
      {runs.data ? (
        <div className="rows">
          {runs.data.runs.length ? (
            runs.data.runs.map((run) => (
              <article className="card row" key={run.id}>
                <span>
                  {run.conclusion || run.status} · {run.sha.slice(0, 8)} ·{" "}
                  {run.date.slice(0, 10)}
                </span>
                <a href={run.url}>View workflow</a>
              </article>
            ))
          ) : (
            <p>
              {local
                ? "Local publications appear immediately. Production workflow runs are available in the hosted dashboard."
                : "No production runs found."}
            </p>
          )}
        </div>
      ) : (
        <Loading state={runs} retry={refresh} />
      )}
      <h2>Published versions</h2>
      {history.data ? (
        <div className="rows">
          {history.data.versions.map((version) => (
            <article className="card row" key={version.sha}>
              <span>
                {version.message} · {version.date?.slice(0, 10)}
              </span>
              <button
                className="button ghost"
                disabled={!overview.data || mutation.busy}
                onClick={() =>
                  setConfirm({
                    title: "Restore this publication?",
                    description: local
                      ? "This version will be shown on the local public portfolio."
                      : "A new commit will queue the restored version for deployment.",
                    run: () =>
                      mutation.run(
                        "restore",
                        "POST",
                        { head: overview.data.head, version: version.sha },
                        local
                          ? "Local publication restored."
                          : "Restore committed. Deployment pending.",
                      ),
                  })
                }
              >
                Restore
              </button>
            </article>
          ))}
        </div>
      ) : (
        <Loading state={history} retry={refresh} />
      )}
      {confirm && (
        <Confirmation
          action={confirm}
          close={() => setConfirm(null)}
          busy={mutation.busy}
        />
      )}
    </>
  );
}
const nav = [
  ["dashboard", House],
  ...sections.map((section) => [
    section,
    section === "projects"
      ? FolderOpen
      : section === "settings"
        ? Settings
        : FileText,
  ]),
  ["media", Upload],
  ["deployments", Archive],
];
function Module({ csrf }) {
  const { module } = useParams();
  return Object.hasOwn(fields, module) ? (
    <Editor key={module} section={module} csrf={csrf} />
  ) : (
    <p>Module not found.</p>
  );
}
function Login({ onSignIn }) {
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      await request("/api/auth/login", "POST", fields);
      onSignIn();
    } catch (error) {
      setError(error.message);
      setBusy(false);
    }
  }

  return (
    <main className="card login">
      <span className="mark">
        <Code2 size={20} />
      </span>
      <h1>Portfolio admin</h1>
      <form onSubmit={submit}>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
          />
        </label>
        <div className="actions">
          <button className="button" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <button
            type="button"
            className="button ghost"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "Hide password" : "Show password"}
          </button>
        </div>
      </form>
      <Feedback error={error} />
      <p>
        <Link to="/">Back to portfolio</Link>
      </p>
    </main>
  );
}
export default function Admin() {
  const [rev, setRev] = useState(0),
    [collapsed, setCollapsed] = useState(false),
    [open, setOpen] = useState(false),
    [logoutError, setLogoutError] = useState("");
  const session = useLoad("/api/auth/session", rev),
    location = useLocation();
  const user = session.data?.user;
  if (!session.data)
    return (
      <main className="shell section">
        <Loading state={session} retry={() => setRev(rev + 1)} />
      </main>
    );
  if (!user)
    return location.pathname === "/admin/login" ? (
      <Login onSignIn={() => setRev(rev + 1)} />
    ) : (
      <Navigate to="/admin/login" replace />
    );
  if (["/admin", "/admin/", "/admin/login"].includes(location.pathname))
    return <Navigate to="/admin/dashboard" replace />;
  return (
    <div className={"admin " + (collapsed ? "collapsed" : "")}>
      <aside className="admin-side" data-open={open}>
        <button
          className="icon-button"
          aria-label="Toggle dashboard sidebar"
          onClick={() => {
            setCollapsed(!collapsed);
            setOpen(!open);
          }}
        >
          <Menu size={19} />
        </button>
        <nav aria-label="Dashboard sections">
          {nav.map(([name, _Icon]) => (
            <NavLink
              to={"/admin/" + name}
              data-admin-route
              aria-label={title(name)}
              key={name}
            >
              <_Icon size={17} />
              <span>{title(name)}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div>
        <header className="admin-top">
          <strong>
            <LayoutGrid size={16} className="inline" /> Portfolio management
          </strong>
          <button
            className="button ghost"
            onClick={async () => {
              try {
                await request("/api/auth/logout", "POST", empty, user.csrf);
                setRev(rev + 1);
              } catch (error) {
                setLogoutError(error.message);
              }
            }}
          >
            <LogOut size={16} /> {user.login} · Sign out
          </button>
        </header>
        <main className="admin-body">
          <Feedback error={logoutError} />
          <Routes>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="media" element={<Media csrf={user.csrf} />} />
            <Route
              path="deployments"
              element={<Deployments csrf={user.csrf} />}
            />
            <Route path=":module" element={<Module csrf={user.csrf} />} />
            <Route path="*" element={<p>Module not found.</p>} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
