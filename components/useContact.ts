"use client";
import { useText } from "@/panel/edit/Content";
import { contactFrom } from "@/lib/contact";

export const useContact = () => contactFrom({ "contact.phone": useText("contact.phone"), "contact.email": useText("contact.email"), "contact.linkedin": useText("contact.linkedin"), "contact.booking": useText("contact.booking") });
