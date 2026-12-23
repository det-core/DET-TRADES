// Firebase Authentication helpers. Passwords are never stored in Firestore.
const axios = require('axios');
const config = require('../config');
const { auth } = require('./firebase');
function key(){const k=config.FIREBASE_WEB?.API_KEY;if(!k||String(k).startsWith('YOUR_'))throw Error('Set FIREBASE_WEB.API_KEY in config.js.');return k;}
function url(m){return `https://identitytoolkit.googleapis.com/v1/${m}?key=${key()}`;}
function validEmail(e){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e||''));}
function validPassword(p){return typeof p==='string'&&p.length>=Number(config.AUTH?.PASSWORD_MIN_LENGTH||10)&&/[A-Za-z]/.test(p)&&/\d/.test(p);}
async function signIn(email,password){try{return (await axios.post(url('accounts:signInWithPassword'),{email:String(email).trim().toLowerCase(),password,returnSecureToken:true},{timeout:15000})).data;}catch(e){const c=e.response?.data?.error?.message||'';if(/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD/.test(c))throw Error('Email or password is incorrect.');throw Error('Firebase sign-in failed. Check Firebase Authentication configuration.');}}
async function createAccount(email,password,name){if(!auth)throw Error('Firebase Admin is not configured.');if(!validEmail(email))throw Error('Invalid email address.');if(!validPassword(password))throw Error('Password must be at least 10 characters and contain a letter and a number.');try{return await auth.createUser({email:email.toLowerCase(),password,displayName:name,emailVerified:false});}catch(e){if(e.code==='auth/email-already-exists')throw Error('An authentication account already exists. Use Login.');throw e;}}
async function resetLink(email){if(!auth)throw Error('Firebase Admin is not configured.');return auth.generatePasswordResetLink(email.toLowerCase());}
async function updatePassword(token,password){if(!validPassword(password))throw Error('Password must be at least 10 characters and contain a letter and a number.');try{return (await axios.post(url('accounts:update'),{idToken:token,password,returnSecureToken:true},{timeout:15000})).data;}catch(_){throw Error('Password update failed. Please sign in again.');}}
async function updateEmail(token,email){if(!validEmail(email))throw Error('Invalid email address.');try{const d=(await axios.post(url('accounts:update'),{idToken:token,email:email.toLowerCase(),returnSecureToken:true},{timeout:15000})).data;d.verificationLink=await auth.generateEmailVerificationLink(email.toLowerCase());return d;}catch(e){throw Error(e.response?.data?.error?.message||'Email update failed.');}}
module.exports={validEmail,validPassword,signIn,createAccount,resetLink,updatePassword,updateEmail};
