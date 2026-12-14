import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1").replace(/\/+$/, "");
const AUTH_ENDPOINTS = {
  register: `${API_BASE_URL}/auth/register`,
  login: `${API_BASE_URL}/auth/login`,
  forgotPassword: `${API_BASE_URL}/auth/forgot-password`,
  resetPassword: `${API_BASE_URL}/auth/reset-password`,
};
const TASKS_ENDPOINT = `${API_BASE_URL}/tasks`;
const ADMIN_ENDPOINT = `${API_BASE_URL}/admin`;

function findJwtToken(data) {
  if (!data || typeof data !== "object") {
    if (typeof data !== "string") return "";
    const parts = data.split(".");
    return parts.length === 3 && parts.every(Boolean) ? data : "";
  }

  const entries = Object.entries(data);
  const tokenKeys = ["accesstoken", "jwttoken", "token", "jwt"];
  for (const key of tokenKeys) {
    const match = entries.find(
      ([entryKey, value]) =>
        entryKey.replace(/[^a-z]/gi, "").toLowerCase() === key &&
        typeof value === "string" &&
        value.split(".").length === 3 &&
        value.split(".").every(Boolean),
    );
    if (match) {
      return match[1];
    }
  }

  for (const [, value] of entries) {
    if (typeof value !== "object" || value === null) continue;
    const nestedToken = findJwtToken(value);
    if (nestedToken) {
      return nestedToken;
    }
  }
  return "";
}

function App() {
  const [page, setPage] = useState("workspace");
  const [method, setMethod] = useState("GET");
  const [getUrl, setGetUrl] = useState("");
  const [getResponse, setGetResponse] = useState("");
  const [postUrl, setPostUrl] = useState("");
  const [postBody, setPostBody] = useState('{\n  "title": "hello"\n}');
  const [postResponse, setPostResponse] = useState("");
  const [requestTab, setRequestTab] = useState("headers");
  const [requestHeaders, setRequestHeaders] = useState([{ name: "", value: "" }]);
  const [isLoading, setIsLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [authNoticeType, setAuthNoticeType] = useState("success");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [jwtToken, setJwtToken] = useState("");
  const [authResetToken, setAuthResetToken] = useState("");
  const [authUser, setAuthUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskStatus, setTaskStatus] = useState("todo");
  const [taskPriority, setTaskPriority] = useState("medium");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskLoading, setTaskLoading] = useState(false);
  const [taskNotice, setTaskNotice] = useState("");
  const [taskNoticeType, setTaskNoticeType] = useState("success");
  const [taskFilter, setTaskFilter] = useState("all");
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminStats, setAdminStats] = useState(null);

  useEffect(() => {
    const savedToken = localStorage.getItem("requestly_token");
    const savedUser = localStorage.getItem("requestly_user");
    if (savedToken) setJwtToken(savedToken);
    if (savedUser) {
      try {
        setAuthUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem("requestly_user");
      }
    }
  }, []);

  useEffect(() => {
    if (page === "tasks" && jwtToken) {
      loadTasks();
    }
    if (page === "admin" && jwtToken) {
      loadAdmin();
    }
  }, [page, jwtToken]);

  function buildRequestHeaders(includeJsonContentType) {
    const headers = new Headers();
    if (includeJsonContentType) {
      headers.set("Content-Type", "application/json");
    }

    for (const header of requestHeaders) {
      const name = header.name.trim();
      if (!name && !header.value.trim()) {
        continue;
      }
      headers.set(name, header.value);
    }

    return headers;
  }

  async function fetchData(url, options) {
    const response = await fetch(url, options);
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
      ? await response.json()
      : await response.text();
    if (!response.ok) {
      const message =
        body && typeof body === "object"
          ? body.message || body.error || JSON.stringify(body)
          : body;
      throw new Error(message ? `${message} (HTTP ${response.status})` : `HTTP error! Status: ${response.status}`);
    }
    return body;
  }

  const handleRequest = async (event) => {
    event.preventDefault();
    const url = method === "GET" ? getUrl : postUrl;
    setIsLoading(true);
    try {
      const hasBody = ["POST", "PUT", "PATCH"].includes(method);
      const headers = buildRequestHeaders(hasBody);
      const data = await fetchData(url, {
        method,
        headers,
        ...(hasBody ? { body: postBody } : {}),
      });
      const formatted =
        typeof data === "string" ? data : JSON.stringify(data, null, 2);
      if (method === "GET") setGetResponse(formatted);
      else setPostResponse(formatted);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed.";
      if (method === "GET") setGetResponse(message);
      else setPostResponse(message);
    } finally {
      setIsLoading(false);
    }
  };

  function clearExpiredSession(message) {
    localStorage.removeItem("requestly_token");
    localStorage.removeItem("requestly_user");
    setJwtToken("");
    setAuthUser(null);
    setTasks([]);
    setAuthNotice(message || "Your session has expired. Please log in again.");
    setAuthNoticeType("error");
    setPage("login");
  }

  async function loadTasks() {
    setTaskLoading(true);
    setTaskNotice("");
    try {
      const response = await axios.get(TASKS_ENDPOINT, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      setTasks(response.data?.data?.tasks || []);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearExpiredSession(error.response.data?.message);
        return;
      }
      setTaskNotice(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : "Unable to load tasks.",
      );
      setTaskNoticeType("error");
    } finally {
      setTaskLoading(false);
    }
  }

  async function createTask(event) {
    event.preventDefault();
    if (!jwtToken) {
      openAuth("login");
      return;
    }
    setTaskLoading(true);
    try {
      await axios.post(
        TASKS_ENDPOINT,
        {
          title: taskTitle,
          description: taskDescription,
          status: taskStatus,
          priority: taskPriority,
          assignee: taskAssignee,
        },
        { headers: { Authorization: `Bearer ${jwtToken}` } },
      );
      setTaskTitle("");
      setTaskDescription("");
      setTaskStatus("todo");
      setTaskPriority("medium");
      setTaskAssignee("");
      setTaskNotice("Task created successfully.");
      setTaskNoticeType("success");
      await loadTasks();
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearExpiredSession(error.response.data?.message);
        return;
      }
      setTaskNotice(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : "Unable to create task.",
      );
      setTaskNoticeType("error");
    } finally {
      setTaskLoading(false);
    }
  }

  async function updateTask(taskId, patch) {
    try {
      await axios.patch(`${TASKS_ENDPOINT}/${taskId}`, patch, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      setTaskNotice("Task updated successfully.");
      setTaskNoticeType("success");
      await loadTasks();
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearExpiredSession(error.response.data?.message);
        return;
      }
      setTaskNotice(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : "Unable to update task.",
      );
      setTaskNoticeType("error");
    }
  }

  async function deleteTask(taskId) {
    try {
      await axios.delete(`${TASKS_ENDPOINT}/${taskId}`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      setTaskNotice("Task deleted successfully.");
      setTaskNoticeType("success");
      await loadTasks();
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearExpiredSession(error.response.data?.message);
        return;
      }
      setTaskNotice(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : "Unable to delete task.",
      );
      setTaskNoticeType("error");
    }
  }

  async function loadAdmin() {
    setTaskLoading(true);
    try {
      const headers = { Authorization: `Bearer ${jwtToken}` };
      const [dashboardResponse, usersResponse] = await Promise.all([
        axios.get(`${ADMIN_ENDPOINT}/dashboard`, { headers }),
        axios.get(`${ADMIN_ENDPOINT}/users`, { headers }),
      ]);
      setAdminStats(dashboardResponse.data?.data || null);
      setAdminUsers(usersResponse.data?.data?.users || []);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearExpiredSession(error.response.data?.message);
        return;
      }
      setTaskNotice(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : "Unable to load admin data.",
      );
      setTaskNoticeType("error");
    } finally {
      setTaskLoading(false);
    }
  }

  async function changeUserRole(userId, role) {
    try {
      await axios.patch(`${ADMIN_ENDPOINT}/users/${userId}/role`, { role }, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      await loadAdmin();
    } catch (error) {
      setTaskNotice(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : "Unable to update user role.",
      );
      setTaskNoticeType("error");
    }
  }

  async function deleteUser(userId) {
    try {
      await axios.delete(`${ADMIN_ENDPOINT}/users/${userId}`, {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      await loadAdmin();
    } catch (error) {
      setTaskNotice(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : "Unable to delete user.",
      );
      setTaskNoticeType("error");
    }
  }

  const openAuth = (nextPage) => {
    setAuthNotice("");
    setAuthResetToken("");
    setAuthPassword("");
    setPage(nextPage);
  };

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    if (isRegister && authName.trim().length < 2) {
      setAuthNotice("Full name must be at least 2 characters.");
      setAuthNoticeType("error");
      return;
    }
    if (page !== "forgot" && new TextEncoder().encode(authPassword).length > 72) {
      setAuthNotice("Password must not exceed 72 UTF-8 bytes.");
      setAuthNoticeType("error");
      return;
    }

    setAuthLoading(true);
    setAuthNotice("");
    setJwtToken("");

    try {
      if (page === "forgot") {
        const response = await axios.post(AUTH_ENDPOINTS.forgotPassword, {
          email: authEmail,
        });
        const resetToken =
          response.data?.data?.resetToken ||
          findJwtToken(response.data);
        setAuthResetToken(resetToken);
        setAuthNotice(
          resetToken
            ? "Reset token generated. Continue to set a new password."
            : response.data?.message || "If the account exists, password reset instructions were sent.",
        );
        setAuthNoticeType("success");
        if (resetToken) setPage("reset");
        return;
      }

      if (page === "reset") {
        await axios.post(AUTH_ENDPOINTS.resetPassword, {
          token: authResetToken,
          password: authPassword,
        });
        setAuthPassword("");
        setAuthResetToken("");
        setAuthNotice("Password reset successful. Please log in.");
        setAuthNoticeType("success");
        setPage("login");
        return;
      }

      const response = await axios.post(
        isRegister ? AUTH_ENDPOINTS.register : AUTH_ENDPOINTS.login,
        isRegister
          ? { name: authName.trim(), email: authEmail, password: authPassword }
          : { email: authEmail, password: authPassword },
      );
      const token = findJwtToken(response.data);
      const user =
        response.data?.data?.user ||
        response.data?.user ||
        null;
      setJwtToken(token);
      setAuthUser(user);
      if (token) {
        localStorage.setItem("requestly_token", token);
        localStorage.setItem("requestly_user", JSON.stringify(user));
      }
      setAuthNotice(
        token
          ? isRegister
            ? "Registration successful."
            : "Login successful."
          : "The request succeeded, but no JWT token was found in the response.",
      );
      setAuthNoticeType(token ? "success" : "error");
      if (token) setPage("workspace");
    } catch (error) {
      const responseData = axios.isAxiosError(error)
        ? error.response?.data
        : null;
      const validationErrors =
        responseData?.errors && typeof responseData.errors === "object"
          ? Object.values(responseData.errors).find(
              (message) => typeof message === "string",
            )
          : "";
      const responseMessage =
        typeof responseData?.message === "string"
          ? responseData.message
          : typeof responseData?.error === "string"
            ? responseData.error
            : "";
      const errorMessage = validationErrors || responseMessage ||
        (axios.isAxiosError(error) && error.response
          ? `Request failed with status ${error.response.status}.`
          : error instanceof Error
            ? error.message
            : "The authentication request failed.");
      setAuthNotice(errorMessage);
      setAuthNoticeType("error");
    } finally {
      setAuthLoading(false);
    }
  };

  const isRegister = page === "register";

  return (
    <main className="app-shell">
      <header className="topbar">
        <button
          className="brand"
          type="button"
          onClick={() => setPage("workspace")}
          aria-label="Go to API workspace"
        >
          <span className="brand-mark" aria-hidden="true">
            {"{ }"}
          </span>
          <span>requestly</span>
          <span className="brand-tag">API STUDIO</span>
        </button>
        <nav className="topbar-actions" aria-label="Main navigation">
          <button
            className={`nav-link ${page === "workspace" ? "is-current" : ""}`}
            type="button"
            onClick={() => setPage("workspace")}
          >
            Workspace
          </button>
          <button
            className={`nav-link ${page === "tasks" ? "is-current" : ""}`}
            type="button"
            onClick={() => jwtToken ? setPage("tasks") : openAuth("login")}
          >
            Tasks
          </button>
          {authUser?.role === "admin" && (
            <button
              className={`nav-link ${page === "admin" ? "is-current" : ""}`}
              type="button"
              onClick={() => setPage("admin")}
            >
              Admin
            </button>
          )}
          <span className="nav-divider" aria-hidden="true" />
          {jwtToken ? (
            <>
              <span className="nav-user">{authUser?.name || "Signed in"}</span>
              <button
                className="button button-small button-accent"
                type="button"
                onClick={() => {
                  localStorage.removeItem("requestly_token");
                  localStorage.removeItem("requestly_user");
                  setJwtToken("");
                  setAuthUser(null);
                  setPage("login");
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                className={`nav-link ${page === "login" ? "is-current" : ""}`}
                type="button"
                onClick={() => openAuth("login")}
              >
                Log in
              </button>
              <button
                className="button button-small button-accent"
                type="button"
                onClick={() => openAuth("register")}
              >
                Create account
              </button>
            </>
          )}
        </nav>
      </header>

      {page === "workspace" ? (
        <section className="workspace">
          <div className="page-heading">
            <div>
              <p className="eyebrow">REQUESTLY <span aria-hidden="true">/</span> API WORKSPACE</p>
              <h1>APIs, made simple.</h1>
              <p className="heading-copy">
                A clear, focused space to send requests and understand every response.
              </p>
            </div>
            <div className="connection-indicator">
              <span className="status-dot" />
              Ready to send
            </div>
          </div>

          <section className="request-card" aria-label="API request builder">
            <div className="card-heading">
              <div>
                <h2>Start with a request</h2>
                <p>Choose a method, add an endpoint, and see what comes back.</p>
              </div>
              <span className="step-count">01 / REQUEST</span>
            </div>

            <div className="method-tabs" role="tablist" aria-label="HTTP method">
              <button
                className={`method-tab ${method === "GET" ? "selected get" : ""}`}
                type="button"
                role="tab"
                aria-selected={method === "GET"}
                onClick={() => {
                  setMethod("GET");
                  setRequestTab("headers");
                }}
              >
                <span className="method-indicator" />
                GET
              </button>
              <button
                className={`method-tab ${method === "POST" ? "selected post" : ""}`}
                type="button"
                role="tab"
                aria-selected={method === "POST"}
                onClick={() => {
                  setMethod("POST");
                  setRequestTab("body");
                }}
              >
                <span className="method-indicator" />
                POST
              </button>
              {["PUT", "PATCH", "DELETE"].map((item) => (
                <button
                  key={item}
                  className={`method-tab ${method === item ? `selected ${item.toLowerCase()}` : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={method === item}
                  onClick={() => {
                    setMethod(item);
                    setRequestTab(["PUT", "PATCH"].includes(item) ? "body" : "headers");
                  }}
                >
                  <span className="method-indicator" />
                  {item}
                </button>
              ))}
            </div>

            <form
              className="request-form"
              onSubmit={handleRequest}
            >
              <label className="field-label" htmlFor="request-url">
                Request URL
              </label>
              <div className="url-row">
                <span className={`url-method ${method.toLowerCase()}`}>
                  {method}
                </span>
                <input
                  id="request-url"
                  className="text-input url-input"
                  type="url"
                  placeholder="https://api.example.com/v1/resource"
                  value={method === "GET" ? getUrl : postUrl}
                  onChange={(event) =>
                    method === "GET"
                      ? setGetUrl(event.target.value)
                      : setPostUrl(event.target.value)
                  }
                  required
                />
                <button
                  className="button button-accent send-button"
                  type="submit"
                  disabled={isLoading}
                >
                  {isLoading ? "Sending…" : "Send request"}
                  <span aria-hidden="true">↗</span>
                </button>
              </div>

              <div
                className="request-detail-tabs"
                role="tablist"
                aria-label="Request details"
              >
                {["POST", "PUT", "PATCH"].includes(method) && (
                  <button
                    className={`request-detail-tab ${requestTab === "body" ? "selected" : ""}`}
                    type="button"
                    role="tab"
                    aria-selected={requestTab === "body"}
                    aria-controls="request-body-panel"
                    onClick={() => setRequestTab("body")}
                  >
                    Body
                  </button>
                )}
                <button
                  className={`request-detail-tab ${requestTab === "headers" ? "selected" : ""}`}
                  type="button"
                  role="tab"
                  aria-selected={requestTab === "headers"}
                  aria-controls="request-headers-panel"
                  onClick={() => setRequestTab("headers")}
                >
                  Headers
                </button>
              </div>

              {requestTab === "headers" && (
                <div
                  className="headers-panel"
                  id="request-headers-panel"
                  role="tabpanel"
                  aria-label="Request headers"
                >
                  <div className="header-column-labels" aria-hidden="true">
                    <span>Header</span>
                    <span>Value</span>
                    <span />
                  </div>
                  {requestHeaders.map((header, index) => (
                    <div className="header-row" key={index}>
                      <input
                        className="text-input header-input"
                        type="text"
                        placeholder="Authorization"
                        aria-label={`Header name ${index + 1}`}
                        value={header.name}
                        onChange={(event) =>
                          setRequestHeaders((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, name: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                      <input
                        className="text-input header-input"
                        type="text"
                        placeholder="Bearer token"
                        aria-label={`Header value ${index + 1}`}
                        value={header.value}
                        onChange={(event) =>
                          setRequestHeaders((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, value: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                      <button
                        className="header-remove"
                        type="button"
                        aria-label={`Remove header ${index + 1}`}
                        onClick={() =>
                          setRequestHeaders((current) =>
                            current.filter((_, itemIndex) => itemIndex !== index),
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    className="header-add"
                    type="button"
                    onClick={() =>
                      setRequestHeaders((current) => [
                        ...current,
                        { name: "", value: "" },
                      ])
                    }
                  >
                    + Add header
                  </button>
                </div>
              )}

              {["POST", "PUT", "PATCH"].includes(method) && requestTab === "body" && (
                <div className="body-field">
                  <div
                    id="request-body-panel"
                    role="tabpanel"
                    aria-label="Request body"
                  >
                      <label className="field-label" htmlFor="request-body">
                        Request body <span className="optional-label">JSON</span>
                      </label>
                      <textarea
                        id="request-body"
                        className="text-input code-input"
                        spellCheck="false"
                        value={postBody}
                        onChange={(event) => setPostBody(event.target.value)}
                        aria-label="POST request JSON body"
                      />
                  </div>
                </div>
              )}
            </form>

            <div className="response-section">
              <div className="response-heading">
                <div>
                  <span className="response-kicker">02 / RESPONSE</span>
                  <h3>Response</h3>
                </div>
                <span className="response-format">JSON</span>
              </div>
              <pre className="response-output">
                {(method === "GET" ? getResponse : postResponse) ||
                  "Your response will appear here after you send a request."}
              </pre>
            </div>
          </section>

          <p className="workspace-footnote">
            Requests are sent directly from your browser to the endpoint.
          </p>
        </section>
      ) : page === "tasks" ? (
        <section className="tasks-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">REQUESTLY <span aria-hidden="true">/</span> TASKS</p>
              <h1>Manage tasks.</h1>
              <p className="heading-copy">
                Create, update, track, and delete tasks through the authenticated Tasks API.
              </p>
            </div>
            <span className="connection-indicator">
              <span className="status-dot" />
              {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
            </span>
          </div>

          <form className="task-create-card" onSubmit={createTask}>
            <label className="field-label" htmlFor="task-title">Task title</label>
            <input
              className="text-input"
              id="task-title"
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              minLength={2}
              maxLength={120}
              placeholder="Prepare sprint backlog"
              required
            />
            <label className="field-label" htmlFor="task-description">Description</label>
            <textarea
              className="text-input task-description"
              id="task-description"
              value={taskDescription}
              onChange={(event) => setTaskDescription(event.target.value)}
              maxLength={2000}
              placeholder="Add implementation details"
            />
            <label className="field-label" htmlFor="task-status">Status</label>
            <select
              className="text-input task-select"
              id="task-status"
              value={taskStatus}
              onChange={(event) => setTaskStatus(event.target.value)}
            >
              <option value="todo">Todo</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
            <label className="field-label" htmlFor="task-priority">Priority</label>
            <select
              className="text-input task-select"
              id="task-priority"
              value={taskPriority}
              onChange={(event) => setTaskPriority(event.target.value)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <label className="field-label" htmlFor="task-assignee">Assignee</label>
            <input
              className="text-input"
              id="task-assignee"
              value={taskAssignee}
              onChange={(event) => setTaskAssignee(event.target.value)}
              maxLength={80}
              placeholder="Team member name"
            />
            <button className="button button-accent" type="submit" disabled={taskLoading}>
              {taskLoading ? "Saving…" : "Create task"}
            </button>
          </form>

          {taskNotice && (
            <p className={`task-notice ${taskNoticeType}`} role={taskNoticeType === "error" ? "alert" : "status"}>
              {taskNotice}
            </p>
          )}

          <div className="task-filter-row">
            <span>Filter</span>
            {["all", "todo", "in-progress", "done"].map((status) => (
              <button
                key={status}
                type="button"
                className={taskFilter === status ? "active" : ""}
                onClick={() => setTaskFilter(status)}
              >
                {status === "all" ? "All" : status}
              </button>
            ))}
          </div>

          <div className="task-list" aria-live="polite">
            {tasks
              .filter((task) => taskFilter === "all" || task.status === taskFilter)
              .map((task) => (
              <article className="task-item" key={task._id}>
                <div className="task-item-heading">
                  <div>
                    <h2>{task.title}</h2>
                    {task.description && <p>{task.description}</p>}
                    <div className="task-meta">
                      {task.priority && <span>Priority: {task.priority}</span>}
                      {task.assignee && <span>Assignee: {task.assignee}</span>}
                    </div>
                  </div>
                  <span className={`task-status ${task.status}`}>{task.status}</span>
                </div>
                <div className="task-actions">
                  <select
                    className="text-input task-select task-status-select"
                    aria-label={`Priority for ${task.title}`}
                    value={task.priority || "medium"}
                    onChange={(event) => updateTask(task._id, { priority: event.target.value })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                  <select
                    className="text-input task-select task-status-select"
                    aria-label={`Status for ${task.title}`}
                    value={task.status}
                    onChange={(event) => updateTask(task._id, { status: event.target.value })}
                  >
                    <option value="todo">Todo</option>
                    <option value="in-progress">In progress</option>
                    <option value="done">Done</option>
                  </select>
                  <button
                    className="task-delete"
                    type="button"
                    onClick={() => deleteTask(task._id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
            {!taskLoading && tasks.length === 0 && (
              <p className="task-empty">No tasks yet. Create the first one above.</p>
            )}
          </div>
        </section>
      ) : page === "admin" ? (
        <section className="tasks-page admin-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">REQUESTLY <span aria-hidden="true">/</span> ADMIN</p>
              <h1>Administration.</h1>
              <p className="heading-copy">
                Manage users, roles, and the complete task workflow.
              </p>
            </div>
          </div>

          {taskNotice && (
            <p className={`task-notice ${taskNoticeType}`} role={taskNoticeType === "error" ? "alert" : "status"}>
              {taskNotice}
            </p>
          )}

          {adminStats && (
            <div className="admin-stats">
              <article><strong>{adminStats.users}</strong><span>Users</span></article>
              <article><strong>{adminStats.tasks}</strong><span>Tasks</span></article>
              <article><strong>{adminStats.todo}</strong><span>Todo</span></article>
              <article><strong>{adminStats.inProgress}</strong><span>In progress</span></article>
              <article><strong>{adminStats.done}</strong><span>Done</span></article>
            </div>
          )}

          <div className="admin-users">
            {adminUsers.map((user) => (
              <article className="admin-user-row" key={user._id}>
                <div>
                  <h2>{user.name}</h2>
                  <p>{user.email}</p>
                </div>
                <select
                  className="text-input task-select"
                  aria-label={`Role for ${user.name}`}
                  value={user.role}
                  onChange={(event) => changeUserRole(user._id, event.target.value)}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  className="task-delete"
                  type="button"
                  onClick={() => deleteUser(user._id)}
                >
                  Delete user
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="auth-layout">
          <div className="auth-aside">
            <p className="eyebrow">BUILT FOR BETTER WORKFLOWS</p>
            <h1>
              Your APIs,
              <br />
              <span>in good hands.</span>
            </h1>
            <p>
              Keep your requests organized and get a clearer view of every
              response.
            </p>
            <div className="auth-aside-note">
              <span className="note-mark">↗</span>
              <span>One workspace for the way you build.</span>
            </div>
          </div>

          <div className="auth-card">
            <div className="auth-card-heading">
              <span className="auth-icon" aria-hidden="true">
                {isRegister ? "+" : "→"}
              </span>
              <p className="eyebrow">
                {page === "register"
                  ? "GET STARTED"
                  : page === "forgot"
                    ? "ACCOUNT RECOVERY"
                    : page === "reset"
                      ? "SECURE YOUR ACCOUNT"
                      : "WELCOME BACK"}
              </p>
              <h2>
                {page === "register"
                  ? "Create your account"
                  : page === "forgot"
                    ? "Reset your password"
                    : page === "reset"
                      ? "Choose a new password"
                      : "Log in to Requestly"}
              </h2>
              <p>
                {page === "register"
                  ? "Start building a more organized API workflow."
                  : page === "forgot"
                    ? "Enter your account email to begin recovery."
                    : page === "reset"
                      ? "Enter a strong password for your account."
                      : "Enter your details to continue to your workspace."}
              </p>
            </div>
            <form
              className="auth-form"
              onSubmit={handleAuthSubmit}
              aria-busy={authLoading}
            >
              {isRegister && (
                <div className="auth-field">
                  <label className="field-label" htmlFor="auth-name">
                    Full name
                  </label>
                  <input
                    className="text-input"
                    id="auth-name"
                    type="text"
                    placeholder="Your name"
                    autoComplete="name"
                    minLength={2}
                    maxLength={80}
                    value={authName}
                    onChange={(event) => setAuthName(event.target.value)}
                    required
                  />
                </div>
              )}
              {page !== "reset" && (
                <div className="auth-field">
                  <label className="field-label" htmlFor="auth-email">
                    Email address
                  </label>
                  <input
                    className="text-input"
                    id="auth-email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    maxLength={254}
                    value={authEmail}
                    onChange={(event) => setAuthEmail(event.target.value)}
                    required
                  />
                </div>
              )}
              {page !== "forgot" && (
                <div className="auth-field">
                  <label className="field-label" htmlFor="auth-password">
                    {page === "reset" ? "New password" : "Password"}
                  </label>
                  <input
                    className="text-input"
                    id="auth-password"
                    type="password"
                    placeholder="At least 8 characters"
                    autoComplete={page === "login" ? "current-password" : "new-password"}
                    minLength={8}
                    maxLength={72}
                    value={authPassword}
                    onChange={(event) => setAuthPassword(event.target.value)}
                    required
                  />
                </div>
              )}
              {page === "login" && (
                <button
                  className="forgot-link"
                  type="button"
                  onClick={() => openAuth("forgot")}
                >
                  Forgot password?
                </button>
              )}
              <button
                className="button button-accent auth-submit"
                type="submit"
                disabled={authLoading}
              >
                {authLoading
                  ? "Please wait…"
                  : page === "register"
                    ? "Create account"
                    : page === "forgot"
                      ? "Send reset instructions"
                      : page === "reset"
                        ? "Set new password"
                        : "Log in"}
                <span aria-hidden="true">↗</span>
              </button>
              {authNotice && (
                <p
                  className={`auth-notice ${authNoticeType}`}
                  role={authNoticeType === "error" ? "alert" : "status"}
                >
                  {authNotice}
                </p>
              )}
            </form>
            {["login", "register"].includes(page) && <section className="token-panel" aria-live="polite">
              <div className="token-panel-heading">
                <span className="token-status-dot" />
                <h3>JWT token</h3>
              </div>
              <code className={jwtToken ? "token-value" : "token-placeholder"}>
                {jwtToken ||
                  "The backend JWT token will appear here after successful authentication."}
              </code>
            </section>}
            {["login", "register"].includes(page) && (
              <p className="auth-switch">
                {isRegister ? "Already have an account?" : "New to Requestly?"}{" "}
                <button
                  type="button"
                  onClick={() => openAuth(isRegister ? "login" : "register")}
                >
                  {isRegister ? "Log in" : "Create an account"}
                </button>
              </p>
            )}
            {["forgot", "reset"].includes(page) && (
              <p className="auth-switch">
                <button type="button" onClick={() => openAuth("login")}>
                  Back to log in
                </button>
              </p>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

export default App;
