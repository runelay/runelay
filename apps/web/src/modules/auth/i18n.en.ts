import type { MessagesShape } from "@/lib/i18n/define-messages";
import type { authMessages as ptBR } from "./i18n.pt-BR";

export const authMessages: MessagesShape<typeof ptBR> = {
  signin: {
    title: "Sign in",
    description: "Your connections live here, the same across every agent.",
    submit: "Sign in",
    switchPrompt: "First time?",
    switch: "Create account",
  },
  signup: {
    title: "Create account",
    description: "The first account becomes the owner of this runelay.",
    submit: "Create account",
    switchPrompt: "Already have an account?",
    switch: "Sign in",
  },
  setup: {
    title: "Set up your runelay",
    description: "Create the owner account. It manages this server's connections, memory and keys.",
    submit: "Create owner account",
    switchPrompt: "",
    switch: "",
  },
  fallbackError: "The server didn't respond. Try again in a moment.",
  wait: {
    network: "Too many attempts from this network. Try again in {time}.",
    networkShort: "Too many attempts from this network. Wait before trying again.",
    account: "Too many attempts on this account. Try again in {time}.",
    accountShort: "Too many attempts on this account. Wait before trying again.",
  },
  fields: {
    name: "Name",
    email: "Email",
    setupToken: "Server access code",
    setupTokenHint: "Whoever installed runelay got this code at the end of the install. You can paste the whole link.",
    password: "Password",
    passwordHint: "At least 8 characters.",
  },
  serverErrors: {
    wrongCredentials: "Wrong email or password.",
    emailTaken: "An account with this email already exists. Sign in with it or use another email.",
    invalidEmail: "Check the email you typed.",
    passwordTooLong: "This password is too long.",
    signupClosed: "Sign-ups are closed. Ask whoever runs this runelay for access.",
    setupTokenRequired: "To create the first account, paste the server access code shown at the end of the install.",
  },
};
