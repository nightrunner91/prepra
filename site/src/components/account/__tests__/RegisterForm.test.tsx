import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "../../../lib/auth-client";
import { RegisterForm } from "../RegisterForm";

vi.mock("../../../lib/auth-client", () => ({
  authClient: {
    signIn: { email: vi.fn(), social: vi.fn() },
    signUp: { email: vi.fn() },
  },
}));

const signUpMock = vi.mocked(authClient.signUp.email);

function renderForm() {
  return render(<RegisterForm next="/account" googleEnabled={false} />);
}

async function fillValidFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Имя"), "Никита");
  await user.type(screen.getByLabelText("Email"), "dev@example.com");
  await user.type(screen.getByLabelText("Пароль"), "1234567890");
  await user.type(screen.getByLabelText("Пароль ещё раз"), "1234567890");
}

describe("RegisterForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("не создаёт аккаунт с пустыми полями", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: "Создать аккаунт" }));

    expect(await screen.findByText("Введите email.")).toBeTruthy();
    expect(screen.getByText("Введите имя.")).toBeTruthy();
    expect(screen.getByText("Введите пароль.")).toBeTruthy();
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it("проверяет минимальную длину пароля", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "dev@example.com");
    await user.type(screen.getByLabelText("Пароль"), "short");
    await user.type(screen.getByLabelText("Пароль ещё раз"), "short");
    await user.click(screen.getByRole("button", { name: "Создать аккаунт" }));

    expect(
      await screen.findByText("Пароль должен быть не короче 10 символов."),
    ).toBeTruthy();
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it("требует совпадения паролей", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText("Email"), "dev@example.com");
    await user.type(screen.getByLabelText("Пароль"), "1234567890");
    await user.type(screen.getByLabelText("Пароль ещё раз"), "1234567891");
    await user.click(screen.getByRole("button", { name: "Создать аккаунт" }));

    expect(await screen.findByText("Пароли не совпадают.")).toBeTruthy();
    expect(signUpMock).not.toHaveBeenCalled();
  });

  it("показывает, что email уже занят", async () => {
    signUpMock.mockResolvedValueOnce({
      data: null,
      error: { code: "USER_ALREADY_EXISTS" },
    } as never);

    const user = userEvent.setup();
    renderForm();

    await fillValidFields(user);
    await user.click(screen.getByRole("button", { name: "Создать аккаунт" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(
      "Этот email уже зарегистрирован. Войдите в аккаунт.",
    );
  });

  it("не отправляет форму дважды", async () => {
    signUpMock.mockReturnValueOnce(new Promise(() => {}) as never);

    const user = userEvent.setup();
    renderForm();

    await fillValidFields(user);

    const form = screen
      .getByRole("button", { name: "Создать аккаунт" })
      .closest("form")!;

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(signUpMock).toHaveBeenCalledTimes(1);
  });
});
