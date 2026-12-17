"use client";

import { Button, Checkbox, Input, message } from "antd";
import { Controller, useForm } from "react-hook-form";
import { LockFilled, MailFilled } from "@ant-design/icons";
import Link from "next/link";
import { TLoginUser } from "../types";
import { useLoginMutation } from "../store/api/auth.api";
import { useRouter } from "next/navigation";
import { useState } from "react";

const LoginForm = () => {
  const { control, handleSubmit, reset } = useForm<TLoginUser>();
  const router = useRouter();
  const [login] = useLoginMutation();
  const [submitting, setSubmitting] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();

  const onSubmit = async (data: TLoginUser) => {
    try {
      setSubmitting(true);
      const key = "login";
      messageApi.open({
        key,
        type: "loading",
        content: "Signing in...",
      });
      const result = await login(data);

      if (result?.data) {
        const token = result.data?.data?.accessToken;
        if (token) {
          localStorage.setItem("accessToken", token);
          document.cookie =
            "auth_present=1; path=/; max-age=604800; SameSite=Lax";
        }
        messageApi.open({
          key,
          type: "success",
          content: "Logged in successfully!",
        });
        reset();
        router.push("/chat");
      } else if (result?.error && "data" in result.error) {
        const errorData = result.error.data as { message?: string };
        messageApi.open({
          key,
          type: "error",
          content: errorData?.message || "Invalid credentials",
        });
      } else {
        messageApi.open({
          key,
          type: "error",
          content: "Unable to connect to server.",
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
      <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <div>
          <label
            className="md:text-base text-sm font-semibold pb-2 inline-block"
            htmlFor="email"
          >
            Email or Username
          </label>
          <Controller
            name="email"
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <Input
                id="email"
                size="large"
                placeholder="Enter email or username"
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
            rules={{ required: true }}
            render={({ field }) => (
              <Input.Password
                id="password"
                size="large"
                placeholder="Enter password"
                required
                {...field}
                prefix={<LockFilled style={{ color: "#6D42D8" }} />}
              />
            )}
          />
        </div>

        <div className="flex justify-between items-center">
          <Checkbox defaultChecked>Remember me</Checkbox>

          <Link
            href="/forget-password"
            className="text-[#6D42D8] hover:underline text-sm font-medium"
          >
            Forgot password?
          </Link>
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
          Login
        </Button>

        <p className="md:text-base text-sm font-light text-center">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-semibold text-[#6D42D8] hover:underline">
            Register
          </Link>
        </p>
      </form>
    </div>
  );
};

export default LoginForm;
