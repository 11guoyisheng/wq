<template>
  <main class="auth-page">
    <section class="auth-shell" :class="{ 'is-register': mode === 'register' }">
      <section class="slot info-slot" aria-label="说明区域">
        <div class="track info-track">
          <div class="auth-panel info-panel login-copy">
            <div class="content">
              <span class="badge">围棋对战平台</span>
              <h1>欢迎回来</h1>
              <p>登录后进入对局室，开始 KataGo 练习、在线匹配、题库闯关与棋谱复盘。</p>
              <ul class="info-list">
                <li>快速开始 AI 对局</li>
                <li>匹配在线棋友</li>
                <li>完成死活题提升等级</li>
              </ul>
              <button class="ghost-btn" type="button" @click="switchView('register')">创建账号</button>
            </div>
          </div>

          <div class="auth-panel info-panel register-copy">
            <div class="content">
              <span class="badge">新棋手入门</span>
              <h1>创建账号</h1>
              <p>注册后系统会记录你的对局身份、闯关经验和学习进度。</p>
              <ul class="info-list">
                <li>保存对局身份</li>
                <li>记录闯关经验</li>
                <li>登录后直接进入首页</li>
              </ul>
              <button class="ghost-btn" type="button" @click="switchView('login')">返回登录</button>
            </div>
          </div>
        </div>
      </section>

      <section class="slot form-slot" aria-label="表单区域">
        <div class="track form-track">
          <div class="auth-panel form-panel register-form">
            <div class="content">
              <div class="form-head">
                <h2>注册账号</h2>
                <p>用户名用于对局展示，密码至少 6 位。邮箱暂不提交给后端。</p>
              </div>

              <form class="form-grid" @submit.prevent="submitRegister">
                <div class="field">
                  <label for="registerName">用户名</label>
                  <input id="registerName" v-model.trim="registerName" type="text" placeholder="请输入用户名" autocomplete="username" />
                </div>

                <div class="field">
                  <label for="registerEmail">邮箱</label>
                  <input id="registerEmail" v-model.trim="registerEmail" type="email" placeholder="请输入邮箱" autocomplete="email" />
                </div>

                <div class="field">
                  <label for="registerPassword">密码</label>
                  <input id="registerPassword" v-model="registerPassword" type="password" placeholder="请设置密码" autocomplete="new-password" />
                </div>

                <button class="submit-btn" type="submit">立即注册</button>
              </form>

              <p class="switch-text">
                已有账号？
                <button class="switch-link" type="button" @click="switchView('login')">去登录</button>
              </p>
            </div>
          </div>

          <div class="auth-panel form-panel login-form">
            <div class="content">
              <div class="form-head">
                <h2>登录账号</h2>
                <p>使用用户名和密码登录，成功后进入围棋对战系统。</p>
              </div>

              <form class="form-grid" @submit.prevent="submitLogin">
                <div class="field">
                  <label for="loginAccount">用户名</label>
                  <input id="loginAccount" v-model.trim="loginAccount" type="text" placeholder="请输入用户名" autocomplete="username" />
                </div>

                <div class="field">
                  <label for="loginPassword">密码</label>
                  <input id="loginPassword" v-model="loginPassword" type="password" placeholder="请输入密码" autocomplete="current-password" />
                </div>

                <div class="form-row">
                  <label class="checkbox" for="rememberMe">
                    <input id="rememberMe" v-model="rememberMe" type="checkbox" />
                    <span>记住我</span>
                  </label>
                  <button class="text-link" type="button" @click="message = '当前版本暂未接入找回密码。'">
                    忘记密码？
                  </button>
                </div>

                <button class="submit-btn" type="submit">立即登录</button>
              </form>

              <p class="switch-text">
                还没有账号？
                <button class="switch-link" type="button" @click="switchView('register')">去注册</button>
              </p>
            </div>
          </div>
        </div>
      </section>
    </section>

    <p class="auth-message">{{ message }}</p>
  </main>
</template>

<script setup>
import "../styles/auth.css";
import { onMounted, ref } from "vue";
import { login, me, register, setAuthToken } from "../api";

const mode = ref("login");
const loginAccount = ref("");
const loginPassword = ref("");
const rememberMe = ref(true);
const registerName = ref("");
const registerEmail = ref("");
const registerPassword = ref("");
const message = ref("请输入账号信息。");

function switchView(target) {
  mode.value = target;
  message.value = target === "login" ? "请输入账号信息。" : "创建账号后会自动登录。";
}

async function submitLogin() {
  if (!validateAccount(loginAccount.value, loginPassword.value)) return;
  try {
    const response = await login({
      username: loginAccount.value,
      password: loginPassword.value
    });
    setAuthToken(response.token);
    message.value = "登录成功，正在进入对局。";
    window.location.href = "/index.html";
  } catch (error) {
    message.value = error.message;
  }
}

async function submitRegister() {
  if (!validateAccount(registerName.value, registerPassword.value)) return;
  try {
    const response = await register({
      username: registerName.value,
      password: registerPassword.value
    });
    setAuthToken(response.token);
    message.value = "注册成功，正在进入对局。";
    window.location.href = "/index.html";
  } catch (error) {
    message.value = error.message;
  }
}

function validateAccount(username, password) {
  if (!username || username.length < 3 || username.length > 24) {
    message.value = "用户名长度必须为 3-24 位。";
    return false;
  }
  if (!password || password.length < 6 || password.length > 64) {
    message.value = "密码长度必须为 6-64 位。";
    return false;
  }
  return true;
}

onMounted(async () => {
  try {
    await me();
    window.location.href = "/index.html";
  } catch {
    setAuthToken("");
  }
});
</script>
