const ENV = {
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT ?? 3000,
  DB_URL: process.env.DB_URL ?? "mongodb+srv://abishekry5_db_user:sbgb1uoHfKYmYwHW@cluster0.jdk6nvv.mongodb.net/?appName=Cluster0",
  CLERK_PUBLISHABLE_KEY: process.env.CLERK_PUBLISHABLE_KEY ?? "pk_test_anVzdC1nb2F0LTU2LmNsZXJrLmFjY291bnRzLmRldiQ",
  CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY ?? "sk_test_VD2VDZMirWrRjwLhFv9Z99KOjhIDRZlyeIuyHzHj8J",
  INNGEST_EVENT_KEY: process.env.INNGEST_EVENT_KEY ?? "3Hb1ajHIo4U-AUR0deKhR0AwtkyQq7DbeD90ZS8JtwlLIAYeJMcL4447aNLV9qBNYINA8urgDXzzysmpEiUlig",
  INNGEST_SIGNING_KEY: process.env.INNGEST_SIGNING_KEY ?? "signkey-prod-a8f7150e7e62e7b2920a07453664508efdc8a39c0e0ff4e78d8971efbbd5f7b6",
  STREAM_ACCESS_KEY: process.env.STREAM_ACCESS_KEY ?? "qedejga4ry5j",
  STREAM_ACCESS_SECRET: process.env.STREAM_ACCESS_SECRET ?? "dvx223cxudwp5sb7345xr9bzzw6srmfxu3kkr4nxqtpjmhtpnfr64ewus7yaaw3a",
  CLIENT_URL: process.env.CLIENT_URL ?? "http://localhost:5173",
};

export default ENV;
