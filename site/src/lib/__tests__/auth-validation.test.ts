import { describe, expect, it } from "vitest";
import {
  normalizeEmail,
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirm,
} from "../auth-validation";

describe("auth-validation", () => {
  it("нормализует email", () => {
    expect(normalizeEmail("  Dev@Example.COM ")).toBe("dev@example.com");
  });

  it("проверяет email", () => {
    expect(validateEmail("")).toBe("Введите email.");
    expect(validateEmail("not-an-email")).toBe("Проверьте адрес email.");
    expect(validateEmail("dev@example.com")).toBeNull();
  });

  it("проверяет пароль", () => {
    expect(validatePassword("")).toBe("Введите пароль.");
    expect(validatePassword("short")).toBe(
      "Пароль должен быть не короче 10 символов.",
    );
    expect(validatePassword("a".repeat(129))).toBe(
      "Пароль слишком длинный. Максимум 128 символов.",
    );
    expect(validatePassword("1234567890")).toBeNull();
  });

  it("проверяет повтор пароля", () => {
    expect(validatePasswordConfirm("1234567890", "")).toBe(
      "Повторите пароль.",
    );
    expect(validatePasswordConfirm("1234567890", "1234567891")).toBe(
      "Пароли не совпадают.",
    );
    expect(validatePasswordConfirm("1234567890", "1234567890")).toBeNull();
  });

  it("проверяет имя", () => {
    expect(validateName("")).toBe("Введите имя.");
    expect(validateName("   ")).toBe("Введите имя.");
    expect(validateName("a".repeat(81))).toBe(
      "Имя слишком длинное. Максимум 80 символов.",
    );
    expect(validateName("Никита")).toBeNull();
  });
});
