import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "../../../lib/auth-client";
import { LoginForm } from "../LoginForm";

vi.mock("../../../lib/auth-client", () => ({
  authClient: {
    signIn: { email: vi.fn(), social: vi.fn() },
    signUp: { email: vi.fn() },
  },
}));

const signInMock = vi.mocked(authClient.signIn.email);

function renderForm() {
  return render(<LoginForm next="/account" googleEnabled={false} />);
}

describe("LoginForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("не отправляет пустую форму и показывает ошибки полей", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText("Введите email.")).toBeTruthy();
    expect(screen.getByText("Введите пароль.")).toBeTruthy();
    expect(signInMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe(
      "true",
    );
  });

  it("проверяет формат email", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.type(screen.getByLabelText("Пароль"), "1234567890");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText("Проверьте адрес email.")).toBeTruthy();
    expect(signInMock).not.toHaveBeenCalled();
  });

  it("проверяет минимальную длину пароля", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "dev@example.com");
    await user.type(screen.getByLabelText("Пароль"), "short");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    expect(
      await screen.findByText("Пароль должен быть не короче 10 символов."),
    ).toBeTruthy();
    expect(signInMock).not.toHaveBeenCalled();
  });

  it("показывает серверную ошибку и возвращает фокус на неё", async () => {
    signInMock.mockResolvedValueOnce({
      data: null,
      error: { code: "TOO_MANY_REQUESTS" },
    } as never);

    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "dev@example.com");
    await user.type(screen.getByLabelText("Пароль"), "1234567890");
    await user.click(screen.getByRole("button", { name: "Войти" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "Слишком много попыток. Подождите минуту и повторите.",
    );
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect(
      (screen.getByRole("button", { name: "Войти" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it("показывает пароль по кнопке", async () => {
    const user = userEvent.setup();
    renderForm();

    const password = screen.getByLabelText("Пароль") as HTMLInputElement;
    await user.type(password, "1234567890");
    await user.click(screen.getByRole("button", { name: "Показать пароль" }));

    expect(password.type).toBe("text");
    expect(
      screen.getByRole("button", { name: "Скрыть пароль" }),
    ).toBeTruthy();
  });

  it("не отправляет форму дважды", async () => {
    signInMock.mockReturnValueOnce(new Promise(() => {}) as never);

    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "dev@example.com");
    await user.type(screen.getByLabelText("Пароль"), "1234567890");

    const form = screen
      .getByRole("button", { name: "Войти" })
      .closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(signInMock).toHaveBeenCalledTimes(1);
  });
});
