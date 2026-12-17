"use client";

import { Button, Input, message } from "antd";
import { Controller, useForm } from "react-hook-form";
import { LockFilled, MailFilled, UserOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useSignupMutation } from "../store/api/auth.api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { TUser } from "../types";

export type { TUser };

interface SignupFields {
  name: string;
  username?: string;
  email: string;
  password: string;
}

const SignupForm = () => {
  const [messageApi, contextHolder] = message.useMessage();
  const { control, handleSubmit, reset } = useForm<SignupFields>();
  const [signup] = useSignupMutation();
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();

  const onSubmit = async (data: SignupFields) => {
    try {
      setSubmitting(true);
      const key = "signup";
      messageApi.open({
        key,
        type: "loading",
        content: "Creating your account...",
      });

      const formattedData = {
        password: data.password,
        user: {
          email: data.email.trim(),
          name: data.name.trim(),
          ...(data.username?.trim()
            ? { username: data.username.trim().toLowerCase() }
            : {}),
        },
      };

      const result = await signup(formattedData);

      if (result?.data) {
        messageApi.open({
          key,
          type: "success",
          content: "Account created! Redirecting to login...",
        });
        reset();
        router.push("/login");
      } else if (result?.error && "data" in result.error) {
        const errorData = result.error.data as {
          message?: string;
          errorSources?: Array<{ message?: string }>;
        };
        const detail =
          errorData?.errorSources?.[0]?.message ||
          errorData?.message ||
          "Registration failed";
        messageApi.open({ key, type: "error", content: detail });
      } else {
        messageApi.open({
          key,
          type: "error",
          content: "An unexpected error occurred.",
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-8">
      {contextHolder}
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
        <div>
          <label
            className="md:text-base text-sm font-semibold pb-2 inline-block"
            htmlFor="name"
          >
            Full Name
          </label>
          <Controller
            name="name"
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <Input
                id="name"
                size="large"
                placeholder="Enter your full name"
                required
                {...field}
                prefix={<UserOutlined style={{ color: "#6D42D8" }} />}
              />
            )}
          />
        </div>

        <div>
          <label
            className="md:text-base text-sm font-semibold pb-2 inline-block"
            htmlFor="username"
          >
            Username <span className="text-xs font-normal text-gray-400">(optional)</span>
          </label>
          <Controller
            name="username"
            control={control}
            render={({ field }) => (
              <Input
                id="username"
                size="large"
                placeholder="e.g. alex_dev"
                {...field}
                prefix={<span className="text-[#6D42D8] font-bold">@</span>}
              />
            )}
          />
        </div>

        <div>
          <label
            className="md:text-base text-sm font-semibold pb-2 inline-block"
            htmlFor="email"
          >
            Email
          </label>
          <Controller
            name="email"
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <Input
                id="email"
                type="email"
                size="large"
                placeholder="Enter email"
                required
                {...field}
                prefix={<MailFilled style={{ color: "#6D42D8" }} />}
              />
            )}
          />
        </div>

        <div>
          <label
            className="md:text-base text-sm font-semibold pb-2 inline-block"
            htmlFor="password"
          >
            Password
          </label>
          <Controller
            name="password"
            control={control}
            rules={{ required: true, minLength: 6 }}
            render={({ field }) => (
              <Input.Password
                id="password"
                size="large"
                placeholder="At least 6 characters"
                required
                minLength={6}
                {...field}
                prefix={<LockFilled style={{ color: "#6D42D8" }} />}
              />
            )}
          />
        </div>

        <Button
          htmlType="submit"
          loading={submitting}
          variant="filled"
          size="large"
          style={{
            background: "#6D42D8",
            color: "white",
            fontWeight: "bold",
            borderRadius: "100px",
          }}
          className="w-full"
        >
          Sign Up
        </Button>

        <p className="md:text-base text-sm font-light text-center">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#6D42D8] hover:underline">
            Login
          </Link>
        </p>
      </form>
    </div>
  );
};

export default SignupForm;
