interface AuthErrorLike {
  code?: string;
  message?: string;
}

export function signInErrorMessage(error: AuthErrorLike | null): string {
  if (!error) return "Не удалось войти. Попробуйте ещё раз.";
  if (error.code === "TOO_MANY_REQUESTS") {
    return "Слишком много попыток. Подождите минуту и повторите.";
  }
  if (error.code === "EMAIL_NOT_VERIFIED") {
    return "Подтвердите email — письмо уже отправлено.";
  }
  // Не раскрываем, существует ли адрес: одна формулировка на все случаи.
  return "Неверный email или пароль.";
}

export function signUpErrorMessage(error: AuthErrorLike | null): string {
  if (!error) return "Не удалось создать аккаунт. Попробуйте ещё раз.";
  switch (error.code) {
    case "USER_ALREADY_EXISTS":
      return "Этот email уже зарегистрирован. Войдите в аккаунт.";
    case "PASSWORD_TOO_SHORT":
      return "Пароль должен быть не короче 10 символов.";
    case "PASSWORD_TOO_LONG":
      return "Пароль слишком длинный. Максимум 128 символов.";
    case "INVALID_EMAIL":
      return "Проверьте адрес email.";
    case "TOO_MANY_REQUESTS":
      return "Слишком много попыток. Подождите минуту и повторите.";
    default:
      return "Не удалось создать аккаунт. Попробуйте ещё раз.";
  }
}

export function passwordErrorMessage(error: AuthErrorLike | null): string {
  if (!error) return "Не удалось изменить пароль. Попробуйте ещё раз.";
  if (error.code === "INVALID_PASSWORD") return "Текущий пароль неверный.";
  if (error.code === "PASSWORD_TOO_SHORT") {
    return "Пароль должен быть не короче 10 символов.";
  }
  if (error.code === "PASSWORD_ALREADY_SET") {
    return "Пароль уже задан. Используйте смену пароля.";
  }
  return "Не удалось изменить пароль. Попробуйте ещё раз.";
}
