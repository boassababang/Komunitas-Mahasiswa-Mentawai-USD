/* App: Komunitas USD - client-only prototype
   - Menyimpan data di localStorage
   - Admin mode berdasarkan password lokal (default: admin123)
   - Sinkronisasi kalender akademik via academicCalendar.json
   - Rich text editor untuk berita dengan upload media (image, video, dokumen)
*/

const STORE_KEYS = {
  news: 'usd_news_v2',
  docs: 'usd_docs_v1',
  students: 'usd_students_v1',
  org: 'usd_org_v1',
  agenda: 'usd_agenda_v1',
  profile: 'usd_profile_v1',
  footer: 'usd_footer_v1',
  header: 'usd_header_v1'
}

const FILE_LIMITS = {
  image: 300 * 1024 * 1024,  // 300 MB
  video: 100 * 1024 * 1024,  // 100 MB
  doc: 100 * 1024 * 1024     // 100 MB
}

let isAdmin = false;
let quillEditor = null;
let headerPreviewTextColor = null;

/* IndexedDB helpers for storing large files (images/videos/docs) */
function openFilesDB(){
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('usd_files_db', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if(!db.objectStoreNames.contains('files')) db.createObjectStore('files', {keyPath: 'id', autoIncrement: true});
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveBlobToIDB(file){
  const db = await openFilesDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    const store = tx.objectStore('files');
    const putReq = store.add({file: file, name: file.name, type: file.type});
    putReq.onsuccess = () => { resolve(putReq.result); db.close(); };
    putReq.onerror = () => { reject(putReq.error); db.close(); };
  });
}

async function getBlobFromIDB(id){
  const db = await openFilesDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readonly');
    const store = tx.objectStore('files');
    const req = store.get(Number(id));
    req.onsuccess = () => { resolve(req.result ? req.result.file : null); db.close(); };
    req.onerror = () => { reject(req.error); db.close(); };
  });
}

async function deleteBlobFromIDB(id){
  const db = await openFilesDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    const store = tx.objectStore('files');
    const req = store.delete(Number(id));
    req.onsuccess = () => { resolve(true); db.close(); };
    req.onerror = () => { reject(req.error); db.close(); };
  });
}

function load(key, fallback){
  try{ return JSON.parse(localStorage.getItem(key)) || fallback; }catch(e){return fallback}
}

function save(key, val){ localStorage.setItem(key, JSON.stringify(val)); }

function initQuill(){
  quillEditor = new Quill('#news-editor', {
    theme: 'snow',
    modules: {
      toolbar: [
        ['bold', 'italic', 'underline'],
        ['list', 'bullet'],
        [{ 'header': [1, 2, 3, false] }],
        ['link'],
        ['clean']
      ]
    },
    placeholder: 'Tulis konten berita di sini...'
  });
}

function validateFile(file, maxSize, allowedTypes){
  if(file.size > maxSize) return `File terlalu besar (max ${(maxSize / (1024*1024)).toFixed(1)} MB, ukuran file: ${(file.size / (1024*1024)).toFixed(1)} MB)`;
  const fileType = file.type.split('/')[0];
  const fileExtension = file.name.split('.').pop().toLowerCase();
  const validExtensions = {
    image: ['jpg', 'jpeg', 'png', 'svg'],
    video: ['mp4', 'webm', 'ogg', 'avi', 'mov'],
    application: ['pdf', 'doc', 'docx']
  };
  
  // Untuk validation yang lebih ketat, cek extension juga
  if(allowedTypes.includes('image')){
    if(!validExtensions.image.includes(fileExtension)) return `Hanya JPG, PNG, SVG yang diterima`;
  }
  if(allowedTypes.includes('video')){
    if(!validExtensions.video.includes(fileExtension)) return `Hanya MP4, WebM, Ogg, AVI, MOV yang diterima`;
  }
  if(allowedTypes.includes('application')){
    if(!validExtensions.application.includes(fileExtension)) return `Hanya PDF, DOC, DOCX yang diterima`;
  }
  
  return null;
}

function readFileAsBase64(file){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function ensureSampleData(){
  if(!localStorage.getItem(STORE_KEYS.news)){
    save(STORE_KEYS.news,[
      {
        id: Date.now(),
        title: 'Orientasi Mahasiswa Baru 2026',
        content: '<p>Kegiatan orientasi dilaksanakan pada 10 September 2026 di lapangan USD.</p>',
        author: 'Admin',
        nim: '2024001',
        year: 2024,
        date: '2026-09-10',
        image: null,
        video: null,
        document: null
      }
    ]);
  }
  if(!localStorage.getItem(STORE_KEYS.docs)){
    save(STORE_KEYS.docs,[
      {id:1,title:'Panduan Kegiatan.pdf',url:'docs/sample-doc-1.txt'}
    ]);
  }
  if(!localStorage.getItem(STORE_KEYS.students)){
    save(STORE_KEYS.students,[]);
  }
  if(!localStorage.getItem(STORE_KEYS.org)){
    save(STORE_KEYS.org,[
      {role:'Ketua',name:'',nim:''},
      {role:'Wakil Ketua',name:'',nim:''},
      {role:'Bendahara',name:'',nim:''},
      {role:'Sekretaris',name:'',nim:''},
      {role:'Divisi Keamanan',name:'',nim:''},
      {role:'Divisi Perkap',name:'',nim:''},
      {role:'PDD',name:'',nim:''},
      {role:'Anggota',name:'',nim:''},
      {role:'HUMAS',name:'',nim:''}
    ]);
  }
  if(!localStorage.getItem(STORE_KEYS.agenda)){
    save(STORE_KEYS.agenda,[]);
  }
  if(!localStorage.getItem(STORE_KEYS.profile)){
    save(STORE_KEYS.profile,{name:'Admin Komunitas',phone:'',location:'',social:''});
  }
  if(!localStorage.getItem('usd_admin_password')){
    localStorage.setItem('usd_admin_password', btoa('admin123'));
  }
}

/* Rendering */
function renderAll(){
  renderNews(); renderDocs(); renderStudents(); renderOrg(); renderAgenda(); renderProfile(); renderHeader(); renderFooter();
  renderNewsAdmin(); renderStudentsAdmin(); renderOrgAdmin();
  toggleAdminUI();
  updateVisitorCount();
}

/* News */
function renderNews(){
  const list = document.getElementById('news-list');
  const news = load(STORE_KEYS.news,[]);
  list.innerHTML = '';
  news.forEach((n,i)=>{
    const el = document.createElement('div'); el.className='news-item';

    const titleEl = document.createElement('strong'); titleEl.textContent = n.title || '';
    const metaEl = document.createElement('div'); metaEl.className = 'news-meta';
    metaEl.innerHTML = `<span>${escapeHtml(n.author||'Tidak ada')} (${escapeHtml(n.nim||'')})</span><span>Angkatan ${escapeHtml(n.year||'')}</span><span>${escapeHtml(n.date||'')}</span>`;

    const contentEl = document.createElement('div'); contentEl.className = 'news-content';
    contentEl.innerHTML = n.content || '';

    el.appendChild(titleEl); el.appendChild(metaEl); el.appendChild(contentEl);

    const mediaWrapper = document.createElement('div'); mediaWrapper.className = 'news-media';

    // Image: support legacy base64 or new idb key
    if(n.image){
      const img = document.createElement('img'); img.className = 'media-thumb'; img.src = n.image; mediaWrapper.appendChild(img);
    } else if(n.imageKey){
      const img = document.createElement('img'); img.className = 'media-thumb'; img.alt = 'Thumbnail';
      // async load blob
      getBlobFromIDB(n.imageKey).then(blob=>{ if(blob){ img.src = URL.createObjectURL(blob); } }).catch(()=>{});
      mediaWrapper.appendChild(img);
    }

    // Video
    if(n.video){
      const vid = document.createElement('video'); vid.className='media-thumb'; vid.controls = true; vid.innerHTML = `<source src="${n.video}">`;
      mediaWrapper.appendChild(vid);
    } else if(n.videoKey){
      const vid = document.createElement('video'); vid.className='media-thumb'; vid.controls = true;
      getBlobFromIDB(n.videoKey).then(blob=>{ if(blob){ vid.src = URL.createObjectURL(blob); } }).catch(()=>{});
      mediaWrapper.appendChild(vid);
    }

    // Document
    if(n.document){
      const a = document.createElement('a'); a.className='btn small'; a.textContent='📄 Download Dokumen'; a.href = n.document; a.download = n.documentName || 'doc'; a.target='_blank'; mediaWrapper.appendChild(a);
    } else if(n.documentKey){
      const a = document.createElement('a'); a.className='btn small'; a.textContent='📄 Download Dokumen'; a.target='_blank';
      getBlobFromIDB(n.documentKey).then(blob=>{ if(blob){ const url = URL.createObjectURL(blob); a.href = url; a.download = n.documentName || 'document'; } }).catch(()=>{});
      mediaWrapper.appendChild(a);
    }

    if(mediaWrapper.children.length) el.appendChild(mediaWrapper);

    // No admin controls in public listing; admin manages via admin panel

    list.appendChild(el);
  });
}

function renderNewsAdmin(){
  const container = document.getElementById('news-admin-list');
  if(!container) return;
  const news = load(STORE_KEYS.news,[]);
  container.innerHTML = '';
  news.forEach((n,i)=>{
    const el = document.createElement('div'); el.className='news-item admin-item';
    const title = document.createElement('strong'); title.textContent = n.title || '';
    const meta = document.createElement('div'); meta.className = 'news-meta'; meta.innerHTML = `${escapeHtml(n.author||'')} (${escapeHtml(n.nim||'')}) <span class="muted">${escapeHtml(n.date||'')}</span>`;
    el.appendChild(title); el.appendChild(meta);

    const controls = document.createElement('div'); controls.className='news-controls';
    const editBtn = document.createElement('button'); editBtn.className='btn small'; editBtn.textContent='✎ Edit'; editBtn.onclick = ()=> openEditNews(i);
    const delBtn = document.createElement('button'); delBtn.className='btn small muted'; delBtn.textContent='🗑 Hapus'; delBtn.onclick = ()=>{ if(confirm('Hapus berita?')) deleteNews(i); };
    const shareBtn = document.createElement('button'); shareBtn.className='btn small'; shareBtn.textContent='📤 Bagikan'; shareBtn.onclick = ()=> openShareModal(i);
    controls.appendChild(editBtn); controls.appendChild(delBtn); controls.appendChild(shareBtn);
    el.appendChild(controls);
    container.appendChild(el);
  });
}

async function addNews(){
  try {
    if(!quillEditor){
      return alert('Editor belum siap. Tunggu sebentar dan coba lagi.');
    }
    
    const title = document.getElementById('news-title').value.trim();
    const author = document.getElementById('news-author').value.trim();
    const nim = document.getElementById('news-nim').value.trim();
    const year = parseInt(document.getElementById('news-year').value) || new Date().getFullYear();
    const content = quillEditor.root.innerHTML.trim();
    
    if(!title) return alert('⚠️ Judul berita tidak boleh kosong');
    if(!author) return alert('⚠️ Nama penulis tidak boleh kosong');
    if(!nim) return alert('⚠️ NIM tidak boleh kosong');
    if(!year || year < 2000) return alert('⚠️ Angkatan tidak valid');
    if(content === '<p><br></p>' || content === '' || content === '<p></p>') return alert('⚠️ Konten berita tidak boleh kosong');
    
    let imageData = null, videoData = null, documentData = null;
    
    // Validasi dan upload image
    const imgFile = document.getElementById('news-image').files[0];
      let imageKey = null;
      if(imgFile){
        const imgErr = validateFile(imgFile, FILE_LIMITS.image, ['image']);
        if(imgErr) return alert('Gambar: ' + imgErr);
        try{ imageKey = await saveBlobToIDB(imgFile); }catch(e){ return alert('Gagal menyimpan gambar: '+e.message); }
      }
    
    // Validasi dan upload video
    const vidFile = document.getElementById('news-video').files[0];
      let videoKey = null;
      if(vidFile){
        const vidErr = validateFile(vidFile, FILE_LIMITS.video, ['video']);
        if(vidErr) return alert('Video: ' + vidErr);
        try{ videoKey = await saveBlobToIDB(vidFile); }catch(e){ return alert('Gagal menyimpan video: '+e.message); }
      }
    
    // Validasi dan upload dokumen
    const docFile = document.getElementById('news-doc').files[0];
      let documentKey = null; let documentName = null;
      if(docFile){
        const docErr = validateFile(docFile, FILE_LIMITS.doc, ['application']);
        if(docErr) return alert('Dokumen: ' + docErr);
        try{ documentKey = await saveBlobToIDB(docFile); documentName = docFile.name; }catch(e){ return alert('Gagal menyimpan dokumen: '+e.message); }
      }
    
    // Simpan ke storage
    const arr = load(STORE_KEYS.news,[]);
    arr.unshift({
      id: Date.now(),
      title: title,
      content: content,
      author: author,
      nim: nim,
      year: year,
      date: new Date().toISOString().slice(0,10),
        imageKey: imageKey,
        videoKey: videoKey,
        documentKey: documentKey,
        documentName: documentName
    });
    save(STORE_KEYS.news, arr);
    
    // Reset form
    document.getElementById('news-title').value = '';
    document.getElementById('news-author').value = '';
    document.getElementById('news-nim').value = '';
    document.getElementById('news-year').value = '';
    quillEditor.setContents([]);
    document.getElementById('news-image').value = '';
    document.getElementById('news-video').value = '';
    document.getElementById('news-doc').value = '';
    
    alert('✅ Berita berhasil dipublikasikan!');
    renderNews();
    renderNewsAdmin();
  } catch(err) {
    console.error('Error saat publikasikan berita:', err);
    alert('❌ Terjadi kesalahan: ' + err.message);
  }
}
 
// Edit functionality for admins
let editingNewsIndex = null;
let editQuillEditor = null;

function openEditNews(i){
  editingNewsIndex = i;
  const arr = load(STORE_KEYS.news,[]);
  const n = arr[i];

  document.getElementById('edit-news-title').value = n.title || '';
  document.getElementById('edit-news-author').value = n.author || '';
  document.getElementById('edit-news-nim').value = n.nim || '';
  document.getElementById('edit-news-year').value = n.year || new Date().getFullYear();

  if(!editQuillEditor){
    editQuillEditor = new Quill('#edit-news-editor', {
      theme: 'snow',
      modules: { toolbar: [ ['bold','italic','underline'], ['list','bullet'], [{ 'header': [1,2,3,false] }], ['link'], ['clean'] ] },
      placeholder: 'Tulis konten berita di sini...'
    });
  }
  editQuillEditor.root.innerHTML = n.content || '';
  document.getElementById('edit-news-image').value = '';
  document.getElementById('edit-news-video').value = '';
  document.getElementById('edit-news-doc').value = '';
  document.getElementById('edit-news-modal').classList.add('show');
}

function closeEditNews(){
  document.getElementById('edit-news-modal').classList.remove('show');
  editingNewsIndex = null;
  if(editQuillEditor) editQuillEditor.setContents([]);
}

async function saveEditNews(){
  try{
    if(editingNewsIndex === null) return;
    const arr = load(STORE_KEYS.news,[]);
    const n = arr[editingNewsIndex];

    const title = document.getElementById('edit-news-title').value.trim();
    const author = document.getElementById('edit-news-author').value.trim();
    const nim = document.getElementById('edit-news-nim').value.trim();
    const year = parseInt(document.getElementById('edit-news-year').value) || new Date().getFullYear();
    const content = editQuillEditor.root.innerHTML.trim();

    if(!title) return alert('⚠️ Judul berita tidak boleh kosong');
    if(!author) return alert('⚠️ Nama penulis tidak boleh kosong');
    if(!nim) return alert('⚠️ NIM tidak boleh kosong');
    if(!year || year < 2000) return alert('⚠️ Angkatan tidak valid');
    if(content === '<p><br></p>' || content === '' || content === '<p></p>') return alert('⚠️ Konten berita tidak boleh kosong');

    n.title = title;
    n.author = author;
    n.nim = nim;
    n.year = year;
    n.content = content;

    // image update
    const imgFile = document.getElementById('edit-news-image').files[0];
    if(imgFile){
      const imgErr = validateFile(imgFile, FILE_LIMITS.image, ['image']); if(imgErr) return alert('Gambar: ' + imgErr);
      if(n.imageKey) try{ await deleteBlobFromIDB(n.imageKey); }catch(e){}
      try{ n.imageKey = await saveBlobToIDB(imgFile); }catch(e){ return alert('Gagal menyimpan gambar: '+e.message); }
    }

    // video update
    const vidFile = document.getElementById('edit-news-video').files[0];
    if(vidFile){
      const vidErr = validateFile(vidFile, FILE_LIMITS.video, ['video']); if(vidErr) return alert('Video: ' + vidErr);
      if(n.videoKey) try{ await deleteBlobFromIDB(n.videoKey); }catch(e){}
      try{ n.videoKey = await saveBlobToIDB(vidFile); }catch(e){ return alert('Gagal menyimpan video: '+e.message); }
    }

    // document update
    const docFile = document.getElementById('edit-news-doc').files[0];
    if(docFile){
      const docErr = validateFile(docFile, FILE_LIMITS.doc, ['application']); if(docErr) return alert('Dokumen: ' + docErr);
      if(n.documentKey) try{ await deleteBlobFromIDB(n.documentKey); }catch(e){}
      try{ n.documentKey = await saveBlobToIDB(docFile); n.documentName = docFile.name; }catch(e){ return alert('Gagal menyimpan dokumen: '+e.message); }
    }

    save(STORE_KEYS.news, arr);
    closeEditNews();
    renderNews();
    renderNewsAdmin();
    alert('✅ Berita berhasil diperbarui!');
  }catch(err){ console.error('Error updating news:', err); alert('❌ Terjadi kesalahan: ' + err.message); }
}



function deleteNews(i){
  if(!confirm('Hapus berita?')) return;
  try{
    const arr = load(STORE_KEYS.news,[]);
    const item = arr[i];
    // delete blobs if present
    if(item){
      if(item.imageKey) { try{ deleteBlobFromIDB(item.imageKey); }catch(e){} }
      if(item.videoKey) { try{ deleteBlobFromIDB(item.videoKey); }catch(e){} }
      if(item.documentKey) { try{ deleteBlobFromIDB(item.documentKey); }catch(e){} }
    }
    arr.splice(i,1);
    save(STORE_KEYS.news,arr);
    renderNews();
    renderNewsAdmin();
  }catch(err){ console.error(err); alert('Gagal menghapus berita: '+err.message); }
}

// Social Media Sharing
let sharingNewsIndex = null;

function openShareModal(i){
  sharingNewsIndex = i;
  const arr = load(STORE_KEYS.news,[]);
  const n = arr[i];
  
  document.getElementById('share-title').textContent = n.title;
  document.getElementById('share-auto').checked = false;
  document.getElementById('share-modal').classList.add('show');
}

function closeShareModal(){
  document.getElementById('share-modal').classList.remove('show');
  sharingNewsIndex = null;
}

function generateShareLink(index) {
  const arr = load(STORE_KEYS.news,[]);
  const n = arr[index];
  // Generate a simple share link showing article details
  const baseUrl = window.location.origin + window.location.pathname;
  const encodedTitle = encodeURIComponent(n.title);
  const encodedAuthor = encodeURIComponent(n.author);
  return `${baseUrl}?article=${index}&title=${encodedTitle}&author=${encodedAuthor}`;
}

function shareToWhatsApp(index) {
  const arr = load(STORE_KEYS.news,[]);
  const n = arr[index];
  const shareLink = generateShareLink(index);
  const text = `📰 *${n.title}*\n\nOleh: ${n.author}\nAngkatan: ${n.year}\n\nBaca selengkapnya: ${shareLink}`;
  const waLink = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(waLink, '_blank', 'width=800,height=600');
}

function shareToFacebook(index) {
  const shareLink = generateShareLink(index);
  const fbLink = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareLink)}`;
  window.open(fbLink, '_blank', 'width=800,height=600');
}

function shareToInstagram(index) {
  const arr = load(STORE_KEYS.news,[]);
  const n = arr[index];
  // Instagram on desktop doesn't have direct sharing like WhatsApp/Facebook, 
  // so we'll provide the text to copy and a guide
  const shareLink = generateShareLink(index);
  const text = `📰 ${n.title}\n\nOleh: ${n.author}\nAngkatan: ${n.year}\n\nBaca di: ${shareLink}\n\n#USD #Komunitas #Berita`;
  
  try {
    navigator.clipboard.writeText(text).then(() => {
      alert('✅ Teks telah disalin ke clipboard!\n\nBuka Instagram dan paste teksnya di caption postingan Anda.');
    });
  } catch (err) {
    alert('📋 Teks untuk Instagram:\n\n' + text + '\n\nSalin dan paste di Instagram Anda');
  }
}

async function shareAutomatic(index) {
  try {
    alert('Membagikan ke semua media sosial...');
    shareToWhatsApp(index);
    await new Promise(r => setTimeout(r, 1000));
    shareToFacebook(index);
    await new Promise(r => setTimeout(r, 1000));
    shareToInstagram(index);
    alert('✅ Bagian otomatis selesai. Periksa semua jendela yang terbuka.');
  } catch (err) {
    console.error('Share error:', err);
    alert('Terjadi kesalahan saat membagikan');
  }
}

// Save sharing history (optional - for analytics)
function logShareAction(index, platform) {
  const shares = load('usd_share_history', []);
  shares.push({
    newsIndex: index,
    platform: platform,
    timestamp: new Date().toISOString()
  });
  save('usd_share_history', shares);
}

/* Docs */
function renderDocs(){
  const list = document.getElementById('docs-list'); const docs = load(STORE_KEYS.docs,[]);
  list.innerHTML='';
  docs.forEach((d,i)=>{
    const el = document.createElement('div'); el.className='doc-item';
    const a = document.createElement('a'); a.textContent=d.title; a.target='_blank';
    if(d.url){ a.href = d.url; a.download = d.title; }
    else if(d.fileKey){
      // resolve blob async
      getBlobFromIDB(d.fileKey).then(blob=>{ if(blob){ a.href = URL.createObjectURL(blob); a.download = d.title || d.name || 'doc'; } }).catch(()=>{});
    }
    el.appendChild(a);
    if(isAdmin){ const del=document.createElement('button'); del.className='btn small muted'; del.textContent='Hapus'; del.onclick=()=>{ if(confirm('Hapus dokumen?')){ deleteDoc(i)} }; el.appendChild(del); }
    list.appendChild(el);
  });
}
async function deleteDoc(i){
  try{
    const arr = load(STORE_KEYS.docs,[]);
    const item = arr[i];
    if(item && item.fileKey){ try{ await deleteBlobFromIDB(item.fileKey); }catch(e){} }
    arr.splice(i,1); save(STORE_KEYS.docs,arr); renderDocs();
  }catch(err){ console.error(err); alert('Gagal menghapus dokumen: '+err.message); }
}

async function uploadDoc(){
  const fileInput = document.getElementById('doc-file'); const titleInput = document.getElementById('doc-title');
  const file = fileInput.files[0]; if(!file) return alert('Pilih file');
  const err = validateFile(file, FILE_LIMITS.doc, ['application']); if(err) return alert('Dokumen: '+err);
  try{
    const key = await saveBlobToIDB(file);
    const arr = load(STORE_KEYS.docs,[]);
    arr.unshift({id:Date.now(), title: titleInput.value || file.name, fileKey: key, name: file.name});
    save(STORE_KEYS.docs,arr); renderDocs(); fileInput.value=''; titleInput.value='';
  }catch(e){ console.error(e); alert('Gagal upload dokumen: '+e.message); }
}

/* Students */
function renderStudents(){
  const container = document.getElementById('students-list'); const students = load(STORE_KEYS.students,[]);
  const sel = document.getElementById('filter-year');
  const searchInput = document.getElementById('students-search');
  const searchTerm = (searchInput && searchInput.value || '').trim().toLowerCase();
  const years = Array.from(new Set(students.map(s=>s.year))).sort();
  sel.innerHTML = '<option value="all">Semua Angkatan</option>' + years.map(y=>`<option value="${y}">${y}</option>`).join('');
  const chosen = sel.value || 'all';
  let toShow = chosen==='all'? students : students.filter(s=>String(s.year)===String(chosen));
  if(searchTerm){
    toShow = toShow.filter(s => (s.name||'').toLowerCase().includes(searchTerm) || (s.nim||'').toLowerCase().includes(searchTerm));
  }
  if(!toShow.length) container.innerHTML='<p>Tidak ada data</p>'; else{
    container.innerHTML = `<table><thead><tr><th>NIM</th><th>Nama</th><th>Angkatan</th><th>Prodi</th></tr></thead><tbody>${toShow.map(s=>`<tr><td>${escapeHtml(s.nim)}</td><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.year)}</td><td>${escapeHtml(s.major)}</td></tr>`).join('')}</tbody></table>`;
  }
}

// Students admin management
let editingStudentIndex = null;

function renderStudentsAdmin(){
  const container = document.getElementById('students-admin-list');
  if(!container) return;
  const students = load(STORE_KEYS.students,[]);
  container.innerHTML = '';
  if(!students.length){ container.innerHTML = '<p>Tidak ada data mahasiswa</p>'; return; }
  students.forEach((s,i)=>{
    const el = document.createElement('div'); el.className = 'doc-item';
    el.innerHTML = `<strong>${escapeHtml(s.name)}</strong> <div class="muted">${escapeHtml(s.nim)} — ${escapeHtml(s.year)} — ${escapeHtml(s.major)}</div>`;
    const edit = document.createElement('button'); edit.className='btn small'; edit.textContent='✎ Edit'; edit.onclick = ()=> openEditStudent(i);
    const del = document.createElement('button'); del.className='btn small muted'; del.textContent='🗑 Hapus'; del.onclick = ()=>{ if(confirm('Hapus data mahasiswa?')) deleteStudent(i); };
    const ctr = document.createElement('div'); ctr.style.marginTop='6px'; ctr.appendChild(edit); ctr.appendChild(del);
    el.appendChild(ctr);
    container.appendChild(el);
  });
}

function clearStudentForm(){
  document.getElementById('student-nim').value = '';
  document.getElementById('student-name').value = '';
  document.getElementById('student-year').value = '';
  document.getElementById('student-major').value = '';
  document.getElementById('add-student').textContent = 'Tambah Mahasiswa';
  editingStudentIndex = null;
}

function openEditStudent(i){
  const students = load(STORE_KEYS.students,[]);
  const s = students[i];
  if(!s) return;
  editingStudentIndex = i;
  document.getElementById('student-nim').value = s.nim || '';
  document.getElementById('student-name').value = s.name || '';
  document.getElementById('student-year').value = s.year || '';
  document.getElementById('student-major').value = s.major || '';
  document.getElementById('add-student').textContent = 'Simpan Perubahan';
}

function addOrSaveStudent(){
  const nim = document.getElementById('student-nim').value.trim();
  const name = document.getElementById('student-name').value.trim();
  const year = parseInt(document.getElementById('student-year').value) || null;
  const major = document.getElementById('student-major').value.trim();
  if(!nim || !name || !year){ return alert('NIM, Nama, dan Angkatan harus diisi'); }
  const arr = load(STORE_KEYS.students,[]);
  if(editingStudentIndex === null){
    arr.unshift({ nim, name, year, major });
  } else {
    arr[editingStudentIndex] = { ...arr[editingStudentIndex], nim, name, year, major };
  }
  save(STORE_KEYS.students, arr);
  clearStudentForm();
  renderStudents();
  renderStudentsAdmin();
}

function deleteStudent(i){
  const arr = load(STORE_KEYS.students,[]);
  arr.splice(i,1);
  save(STORE_KEYS.students,arr);
  renderStudents();
  renderStudentsAdmin();
}

// --- Import / Reset / Restore for students ---
function parseCSVToStudents(text){
  const lines = text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(lines.length === 0) return [];
  const header = lines[0].split(/,|;|\t/).map(h=>h.trim().toLowerCase());
  const cols = header.map(h => h.replace(/"/g,''));
  const out = [];
  for(let i=1;i<lines.length;i++){
    const parts = lines[i].split(/,|;|\t/).map(p=>p.trim().replace(/^"|"$/g,''));
    const obj = {};
    for(let j=0;j<cols.length;j++) obj[cols[j]] = parts[j]||'';
    // Expect columns like nim,name,year,major
    if(obj.nim || obj.name) out.push({ nim: String(obj.nim||''), name: obj.name||'', year: obj.year?Number(obj.year):null, major: obj.major||'' });
  }
  return out;
}

async function importStudentsFile(file, replace=false){
  if(!file) return alert('Pilih file terlebih dahulu');
  try{
    const text = await file.text();
    let parsed = [];
    try{ parsed = JSON.parse(text); if(!Array.isArray(parsed)) parsed = [];}catch(e){ parsed = parseCSVToStudents(text); }
    // normalize parsed
    parsed = parsed.map(p=>({ nim: String((p.nim||p.NIM||'')).trim(), name: (p.name||p.nama||'').trim(), year: p.year?Number(p.year):(p.angkatan?Number(p.angkatan):null), major: (p.major||p.prodi||'').trim() }));
    const current = replace? [] : load(STORE_KEYS.students,[]);
    const map = {};
    current.forEach(s=>{ if(s.nim) map[s.nim] = s; });
    parsed.forEach(s=>{ if(!s.nim) return; if(replace){ map[s.nim] = s; } else { if(!map[s.nim]) map[s.nim] = s; } });
    const out = Object.keys(map).map(k=>map[k]);
    save(STORE_KEYS.students, out);
    renderStudents(); renderStudentsAdmin();
    alert('Impor mahasiswa selesai. Total: ' + out.length);
  }catch(err){ console.error(err); alert('Gagal mengimpor: '+err.message); }
}

function resetStudentsEmpty(){ if(!confirm('Kosongkan semua data mahasiswa?')) return; save(STORE_KEYS.students,[]); renderStudents(); renderStudentsAdmin(); }

function restoreSampleStudents(){
  const sample = [
    { nim: '2024001', name: 'Andi', year: 2024, major: 'Teknik' },
    { nim: '2025002', name: 'Budi', year: 2025, major: 'Hukum' },
    { nim: '2026003', name: 'Citra', year: 2026, major: 'Psikologi' }
  ];
  if(!confirm('Restore contoh data mahasiswa? (Andi, Budi, Citra)')) return;
  save(STORE_KEYS.students, sample);
  renderStudents(); renderStudentsAdmin();
}

/* Org */
function renderOrg(){ 
  const container=document.getElementById('org-structure'); 
  const org=load(STORE_KEYS.org,[]); 
  container.innerHTML = org.map(o=>`<div class="org-node"><strong>${escapeHtml(o.role)}</strong><div>${escapeHtml(o.name||'')}</div><div class="muted">${escapeHtml(o.nim||'')}</div></div>`).join(''); 
}

// Org admin management
let editingOrgIndex = null;

function renderOrgAdmin(){
  const container = document.getElementById('org-admin-list');
  if(!container) return;
  const org = load(STORE_KEYS.org,[]);
  container.innerHTML = '';
  org.forEach((o,i)=>{
    const el = document.createElement('div'); el.className = 'doc-item';
    el.innerHTML = `<strong>${escapeHtml(o.role)}</strong> <div class="muted">${escapeHtml(o.name||'')} (${escapeHtml(o.nim||'')})</div>`;
    const edit = document.createElement('button'); edit.className='btn small'; edit.textContent='✎ Edit'; edit.onclick = ()=> openEditOrg(i);
    const del = document.createElement('button'); del.className='btn small muted'; del.textContent='🗑 Hapus'; del.onclick = ()=>{ if(confirm('Hapus posisi ini?')) deleteOrg(i); };
    const ctr = document.createElement('div'); ctr.style.marginTop='6px'; ctr.appendChild(edit); ctr.appendChild(del);
    el.appendChild(ctr);
    container.appendChild(el);
  });
}

function clearOrgForm(){
  document.getElementById('org-role').value = '';
  document.getElementById('org-name').value = '';
  document.getElementById('org-nim').value = '';
  document.getElementById('add-org').textContent = 'Tambah';
  editingOrgIndex = null;
}

function openEditOrg(i){
  const org = load(STORE_KEYS.org,[]);
  const o = org[i];
  if(!o) return;
  editingOrgIndex = i;
  document.getElementById('org-role').value = o.role || '';
  document.getElementById('org-name').value = o.name || '';
  document.getElementById('org-nim').value = o.nim || '';
  document.getElementById('add-org').textContent = 'Simpan Perubahan';
}

function addOrSaveOrg(){
  const role = document.getElementById('org-role').value.trim();
  const name = document.getElementById('org-name').value.trim();
  const nim = document.getElementById('org-nim').value.trim();
  if(!role){ return alert('Pilih jabatan terlebih dahulu'); }
  const arr = load(STORE_KEYS.org,[]);
  
  // Check for duplicate role (only when adding, not when editing)
  if(editingOrgIndex === null && arr.find((o,idx) => o.role === role && idx !== editingOrgIndex)){
    return alert('Jabatan "' + role + '" sudah ada. Edit atau hapus terlebih dahulu jika ingin mengganti.');
  }
  
  if(editingOrgIndex === null){
    arr.push({ role, name, nim });
  } else {
    arr[editingOrgIndex] = { ...arr[editingOrgIndex], role, name, nim };
  }
  save(STORE_KEYS.org, arr);
  clearOrgForm();
  renderOrg();
  renderOrgAdmin();
}

function deleteOrg(i){
  const arr = load(STORE_KEYS.org,[]);
  arr.splice(i,1);
  save(STORE_KEYS.org,arr);
  renderOrg();
  renderOrgAdmin();
}

// --- Import / Reset / Restore for org ---
function parseCSVToOrg(text){
  const lines = text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(lines.length === 0) return [];
  const header = lines[0].split(/,|;|\t/).map(h=>h.trim().toLowerCase());
  const cols = header.map(h => h.replace(/"/g,''));
  const out = [];
  for(let i=1;i<lines.length;i++){
    const parts = lines[i].split(/,|;|\t/).map(p=>p.trim().replace(/^"|"$/g,''));
    const obj = {};
    for(let j=0;j<cols.length;j++) obj[cols[j]] = parts[j]||'';
    if(obj.role || obj.jabatan) out.push({ role: obj.role||obj.jabatan||'', name: obj.name||obj.nama||'', nim: obj.nim||'' });
  }
  return out;
}

async function importOrgFile(file, replace=false){
  if(!file) return alert('Pilih file terlebih dahulu');
  try{
    const text = await file.text();
    let parsed = [];
    try{ parsed = JSON.parse(text); if(!Array.isArray(parsed)) parsed = [];}catch(e){ parsed = parseCSVToOrg(text); }
    parsed = parsed.map(p=>({ role: (p.role||p.jabatan||'').trim(), name: (p.name||p.nama||'').trim(), nim: (p.nim||'').trim() }));
    const current = replace? [] : load(STORE_KEYS.org,[]);
    const map = {};
    current.forEach(o=>{ if(o.role) map[o.role] = o; });
    parsed.forEach(o=>{ if(!o.role) return; if(replace){ map[o.role] = o; } else { if(!map[o.role]) map[o.role] = o; } });
    const out = Object.keys(map).map(k=>map[k]);
    save(STORE_KEYS.org, out);
    renderOrg(); renderOrgAdmin();
    alert('Impor struktur selesai. Total: ' + out.length);
  }catch(err){ console.error(err); alert('Gagal mengimpor: '+err.message); }
}

function resetOrgEmpty(){ 
  if(!confirm('Kosongkan semua struktur kepengurusan?')) return; 
  save(STORE_KEYS.org,[]); 
  renderOrg(); renderOrgAdmin(); 
}

function restoreSampleOrg(){
  const sample = [
    { role: 'Ketua', name: 'Ketua', nim: '' },
    { role: 'Wakil Ketua', name: 'Wakil Ketua', nim: '' },
    { role: 'Bendahara', name: 'Bendahara', nim: '' },
    { role: 'Sekretaris', name: 'Sekretaris', nim: '' },
    { role: 'Divisi Keamanan', name: 'Divisi Keamanan', nim: '' },
    { role: 'Divisi Perkap', name: 'Divisi Perkap', nim: '' },
    { role: 'PDD', name: 'PDD', nim: '' },
    { role: 'Anggota', name: 'Anggota', nim: '' },
    { role: 'HUMAS', name: 'HUMAS', nim: '' }
  ];
  if(!confirm('Restore struktur sampel? Ini akan mengganti data yang ada')) return;
  save(STORE_KEYS.org, sample);
  renderOrg(); renderOrgAdmin();
}

/* Agenda & Calendar sync */
async function renderAgenda(){ const container=document.getElementById('agenda-list'); const agenda=load(STORE_KEYS.agenda,[]); container.innerHTML = agenda.length? agenda.map(a=>`<div class="agenda-item"><strong>${a.title}</strong><div class="muted">${a.date}</div><p>${a.desc||''}</p></div>`).join('') : '<p>Tidak ada agenda</p>'; }
async function syncAcademicCalendar(showAlert=true){
  try{
    const res = await fetch('academicCalendar.json'); if(!res.ok) throw new Error('Tidak dapat mengambil kalender');
    const data = await res.json(); const agenda = load(STORE_KEYS.agenda,[]);
    data.forEach(ev=>{ if(!agenda.find(a=>a.title===ev.title && a.date===ev.date)) agenda.push(ev); });
    save(STORE_KEYS.agenda, agenda.sort((a,b)=>a.date.localeCompare(b.date)));
    renderAgenda(); 
    if(showAlert) alert('Sinkronisasi kalender selesai');
    console.log('Kalender akademik tersinkronisasi');
  }catch(e){ 
    if(showAlert) alert('Gagal sinkron: '+e.message);
    console.error('Sinkronisasi kalender gagal:', e.message);
  }
}

/* Profile & Footer */
async function renderProfile(){ 
  const p = load(STORE_KEYS.profile,{name:'',email:'',facebook:'',instagram:'',phone:'',location:'',photoKey:null}); 
  let photoHtml = '';
  if(p.photoKey){
    try{
      const blob = await getBlobFromIDB(p.photoKey);
      const url = URL.createObjectURL(blob);
      photoHtml = `<img src="${url}" style="max-width:150px; height:150px; object-fit:cover; border-radius:8px; margin-bottom:15px;">`;
    }catch(e){ console.warn('Photo load failed:', e); }
  }
  
  let socialHtml = '';
  if(p.facebook) socialHtml += `<a href="${p.facebook}" target="_blank" style="display:inline-block; margin-right:10px;"><img src="${SOCIAL_ICONS.facebook}" alt="Facebook" style="width:32px; height:32px;"></a>`;
  if(p.instagram) socialHtml += `<a href="${p.instagram}" target="_blank" style="display:inline-block; margin-right:10px;"><img src="${SOCIAL_ICONS.instagram}" alt="Instagram" style="width:32px; height:32px;"></a>`;
  if(p.email) socialHtml += `<a href="mailto:${p.email}" target="_blank" style="display:inline-block;"><img src="${SOCIAL_ICONS.email}" alt="Email" style="width:32px; height:32px;"></a>`;
  
  document.getElementById('profile-view').innerHTML = `
    <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; text-align: center;">
      ${photoHtml}
      <p style="margin: 10px 0; color: #666; font-size: 13px; text-transform: uppercase; letter-spacing: 1px;">Redaktur</p>
      <h3 style="margin: 5px 0 15px;">${escapeHtml(p.name) || '-'}</h3>
      ${p.email ? `<p style="margin: 5px 0; color: #666;"><a href="mailto:${p.email}">${escapeHtml(p.email)}</a></p>` : ''}
      ${p.phone ? `<p style="margin: 5px 0; color: #666;"><a href="https://wa.me/${p.phone}">WhatsApp: ${escapeHtml(p.phone)}</a></p>` : ''}
      ${p.location ? `<p style="margin: 5px 0; color: #666;">${escapeHtml(p.location)}</p>` : ''}
      ${socialHtml ? `<div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #ddd;">${socialHtml}</div>` : ''}
    </div>
  `;
  
  document.getElementById('profile-photo-preview').innerHTML = photoHtml || '<div style="background: #e0e0e0; width: 100%; height: 100px; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #999;">Tidak ada foto</div>';
  document.getElementById('profile-name').value = p.name;
  document.getElementById('profile-email').value = p.email;
  document.getElementById('profile-facebook').value = p.facebook;
  document.getElementById('profile-instagram').value = p.instagram;
  document.getElementById('profile-phone').value = p.phone;
  document.getElementById('profile-location').value = p.location;
}

/* Header: quote + renungan */
async function renderHeader(){
  const h = load(STORE_KEYS.header,{quote:'',reflection:'',bgKey:null,logoKey:null,source:''});
  const quoteEl = document.getElementById('hero-quote');
  const refEl = document.getElementById('hero-reflection');
  const headerEl = document.querySelector('.header-hero');
  // Set quote/reflection
  if(h.quote) quoteEl.textContent = h.quote; else quoteEl.textContent = 'Tetaplah semangat dan berbuat baik hari ini.';
  if(h.reflection) refEl.innerHTML = h.reflection; else refEl.textContent = 'Renungan Injil hari ini akan ditampilkan di sini.';
  // Load bg image if exists
  if(h.bgKey){
    try{ getBlobFromIDB(h.bgKey).then(b=>{ if(b){ const url=URL.createObjectURL(b); if(headerEl) headerEl.style.backgroundImage = `url(${url})`; }}).catch(()=>{});
    }catch(e){}
  }
  // Load logo override
  if(h.logoKey){
    try{ getBlobFromIDB(h.logoKey).then(b=>{ if(b){ const url=URL.createObjectURL(b); const logo = document.querySelector('.site-logo'); if(logo) logo.src = url; }}).catch(()=>{});
    }catch(e){}
  }
  // Attempt to fetch daily reflection if source provided and not already set today
  if(h.source){
    try{
      const todayKey = 'header_source_date';
      const last = localStorage.getItem(todayKey)||'';
      const today = new Date().toISOString().slice(0,10);
      if(last !== today){
        fetchDailyReflection(h.source).then(data=>{
          if(data && data.text){ refEl.innerHTML = data.text; save(STORE_KEYS.header, Object.assign({},h,{reflection:data.text})); localStorage.setItem(todayKey, today); }
        }).catch(()=>{});
      }
    }catch(e){}
  }
}

async function fetchDailyReflection(sourceUrl){
  // Try to fetch JSON from sourceUrl. Expect {text: '...'} or return null
  try{
    const res = await fetch(sourceUrl);
    if(!res.ok) throw new Error('fetch failed');
    const j = await res.json();
    if(typeof j === 'string') return {text: j};
    if(j.text) return {text: j.text};
    // try common keys
    if(j.content) return {text: j.content};
    if(Array.isArray(j) && j.length) return {text: j[0].text || JSON.stringify(j[0])};
  }catch(e){ console.warn('fetchDailyReflection failed', e.message); }
  return null;
}

async function saveHeaderSettings(){
  const quote = document.getElementById('header-quote').value;
  const reflection = document.getElementById('header-reflection').value;
  const source = document.getElementById('header-source').value;
  const bgInput = document.getElementById('header-bg');
  const logoInput = document.getElementById('header-logo');
  const h = load(STORE_KEYS.header,{quote:'',reflection:'',bgKey:null,logoKey:null,source:''});
  let bgKey = h.bgKey; let logoKey = h.logoKey;
  if(bgInput && bgInput.files[0]){ try{ bgKey = await saveBlobToIDB(bgInput.files[0]); bgInput.value=''; }catch(e){ alert('Gagal menyimpan background: '+e.message); return; } }
  if(logoInput && logoInput.files[0]){ try{ logoKey = await saveBlobToIDB(logoInput.files[0]); logoInput.value=''; }catch(e){ alert('Gagal menyimpan logo: '+e.message); return; } }
  const payload = {quote, reflection, bgKey, logoKey, source};
  save(STORE_KEYS.header, payload);
  renderHeader();
  alert('Header disimpan');
}

function deleteHeaderSettings(){
  if(confirm('Hapus pengaturan header?')){
    save(STORE_KEYS.header, {quote:'',reflection:'',bgKey:null,logoKey:null,source:''});
    // reset logo to default
    const logo = document.querySelector('.site-logo'); if(logo) logo.src = 'logo.svg';
    const headerEl = document.querySelector('.header-hero'); if(headerEl) headerEl.style.backgroundImage = '';
    renderHeader();
    alert('Header direset');
  }
}

// Header preview helpers
function handleHeaderBgPreview(file){
  const preview = document.getElementById('header-bg-preview');
  const headerEl = document.querySelector('.header-hero');
  if(!file){ if(preview) preview.textContent = 'Belum ada background'; return; }
  const url = URL.createObjectURL(file);
  if(preview) { preview.style.backgroundImage = `url(${url})`; preview.textContent = ''; }
  if(headerEl) headerEl.style.backgroundImage = `url(${url})`;
  // compute contrast
  computeImageTextColor(url).then(col => { headerPreviewTextColor = col; applyHeaderTextColor(col); }).catch(()=>{});
}

function handleHeaderLogoPreview(file){
  const preview = document.getElementById('header-logo-preview');
  if(!file){ if(preview) preview.innerHTML = ''; return; }
  const url = URL.createObjectURL(file);
  if(preview) preview.innerHTML = `<img src="${url}" style="max-width:100%; max-height:100%; object-fit:contain;">`;
}

function applyHeaderTextColor(col){
  const quoteEl = document.getElementById('hero-quote');
  const refEl = document.getElementById('hero-reflection');
  if(quoteEl) quoteEl.style.color = col;
  if(refEl) refEl.style.color = col;
}

function computeImageTextColor(src){
  return new Promise((resolve,reject)=>{
    try{
      const img = new Image(); img.crossOrigin='anonymous'; img.src = src;
      img.onload = () => {
        const w = 100, h = 100;
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d'); ctx.drawImage(img,0,0,w,h);
        try{
          const data = ctx.getImageData(0,0,w,h).data; let r=0,g=0,b=0; const total = w*h; for(let i=0;i<data.length;i+=4){ r+=data[i]; g+=data[i+1]; b+=data[i+2]; }
          r/=total; g/=total; b/=total; const lum = 0.2126*r + 0.7152*g + 0.0722*b; resolve(lum < 140 ? '#ffffff' : '#06283D');
        }catch(e){ resolve('#06283D'); }
      };
      img.onerror = ()=> resolve('#06283D');
    }catch(e){ reject(e); }
  });
}

async function saveProfile(){ 
  const p = {
    name: document.getElementById('profile-name').value, 
    email: document.getElementById('profile-email').value,
    facebook: document.getElementById('profile-facebook').value,
    instagram: document.getElementById('profile-instagram').value,
    phone: document.getElementById('profile-phone').value, 
    location: document.getElementById('profile-location').value,
    photoKey: null
  };
  
  // Handle photo upload
  const photoInput = document.getElementById('profile-photo');
  const existingProfile = load(STORE_KEYS.profile, {photoKey: null});
  p.photoKey = existingProfile.photoKey;
  
  if(photoInput && photoInput.files[0]){
    try{
      const photoKey = await saveBlobToIDB(photoInput.files[0]);
      p.photoKey = photoKey;
      photoInput.value = '';
    }catch(e){ 
      alert('Foto gagal disimpan: ' + e.message);
      return;
    }
  }
  
  save(STORE_KEYS.profile, p); 
  renderProfile(); 
  renderFooter(); 
  alert('Profil redaktur disimpan');
}

function deleteProfile(){
  if(confirm('Hapus profil redaktur? Tindakan ini tidak bisa dibatalkan.')){
    save(STORE_KEYS.profile, {name:'',email:'',facebook:'',instagram:'',phone:'',location:'',photoKey:null});
    renderProfile();
    renderFooter();
    alert('Profil redaktur dihapus');
  }
}

function renderFooter(){ 
  const p = load(STORE_KEYS.profile,{name:'',email:'',facebook:'',instagram:'',phone:'',location:'',photoKey:null});
  const footer = load(STORE_KEYS.footer,{description:'Komunitas mahasiswa Universitas Sanata Dharma'});
  
  // Render footer description
  document.getElementById('footer-desc').textContent = footer.description || 'Komunitas mahasiswa Universitas Sanata Dharma';
  document.getElementById('footer-description').value = footer.description || '';
  
  // Render circular profile
  let profileHtml = '';
  if(p.name || p.email){
    // Use gradient placeholder by default
    let photoHtml = `<div style="width:100%; height:100%; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); display:flex; align-items:center; justify-content:center; color:#fff; font-weight:bold; font-size:24px;">${(p.name || 'R').charAt(0).toUpperCase()}</div>`;
    
    // Load photo asynchronously if it exists
    if(p.photoKey){
      getBlobFromIDB(p.photoKey).then(blob=>{
        if(blob){
          const url = URL.createObjectURL(blob);
          // Find the container and update it
          const containers = document.querySelectorAll('.footer-profile .photo-container');
          containers.forEach(container => {
            container.innerHTML = `<img src="${url}" style="width:100%; height:100%; object-fit:cover;">`;
          });
        }
      }).catch(e=>console.warn('Photo load failed:', e));
    }
    
    let socialHtml = '';
    if(p.facebook) socialHtml += `<a href="${p.facebook}" target="_blank" title="Facebook"><img src="${SOCIAL_ICONS.facebook}" alt="Facebook" style="width:20px; height:20px;"></a>`;
    if(p.instagram) socialHtml += `<a href="${p.instagram}" target="_blank" title="Instagram"><img src="${SOCIAL_ICONS.instagram}" alt="Instagram" style="width:20px; height:20px;"></a>`;
    if(p.email) socialHtml += `<a href="mailto:${p.email}" target="_blank" title="Email"><img src="${SOCIAL_ICONS.email}" alt="Email" style="width:20px; height:20px;"></a>`;
    
    profileHtml = `
      <div style="text-align: center;">
        <div style="width:80px; height:80px; margin:0 auto 8px; border-radius:50%; overflow:hidden; border:3px solid #fff; box-shadow:0 2px 8px rgba(0,0,0,0.15);" class="photo-container">
          ${photoHtml}
        </div>
        <p style="margin:4px 0; font-weight:600; font-size:14px; color:#fff;">${escapeHtml(p.name || '')}</p>
        <p style="margin:0 0 10px; font-size:12px; color:rgba(255,255,255,0.8); text-transform:uppercase; letter-spacing:0.5px;">Redaktur</p>
        ${socialHtml ? `<div style="display:flex; gap:6px; justify-content:center;">${socialHtml}</div>` : ''}
      </div>
    `;
  }
  
  document.getElementById('footer-profile').innerHTML = profileHtml;
}

function saveFooterSettings(){
  const desc = document.getElementById('footer-description').value;
  const footer = {description: desc};
  save(STORE_KEYS.footer, footer);
  renderFooter();
  alert('Pengaturan footer disimpan');
}

function resetFooter(){
  save(STORE_KEYS.footer, {description:'Komunitas mahasiswa Universitas Sanata Dharma'});
  renderFooter();
  alert('Footer direset ke default');
}

function updateVisitorCount(){
  const count = parseInt(localStorage.getItem('visitor_count') || '0');
  const el = document.getElementById('visitor-count');
  if(el) el.textContent = count.toLocaleString('id-ID');
}

function initVisitorCounter(){
  try{
    const key = 'visitor_count';
    let count = parseInt(localStorage.getItem(key) || '0');
    count = count + 1;
    localStorage.setItem(key, String(count));
    updateVisitorCount();
  }catch(e){ console.warn('visitor counter failed', e); }
}
function toggleAdminUI(){ document.querySelectorAll('.admin-only').forEach(el=>el.style.display = isAdmin? 'block':'none'); document.getElementById('admin-toggle').textContent = isAdmin? 'Keluar Admin' : 'Masuk Admin'; }
function openAdminModal(){ document.getElementById('admin-modal').classList.add('show'); }
function closeAdminModal(){ document.getElementById('admin-modal').classList.remove('show'); }
function loginAdmin(){ const pass = document.getElementById('admin-password').value || ''; const stored = atob(localStorage.getItem('usd_admin_password')||''); if(pass===stored){ isAdmin=true; closeAdminModal(); toggleAdminUI(); renderAll(); alert('Masuk sebagai admin'); } else alert('Password salah'); }

/* Utilities */
function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

/* Backup / Export / Import functions */
async function collectAllData(){
  const data = {};
  data.news = load(STORE_KEYS.news,[]);
  data.docs = load(STORE_KEYS.docs,[]);
  data.students = load(STORE_KEYS.students,[]);
  data.org = load(STORE_KEYS.org,[]);
  data.agenda = load(STORE_KEYS.agenda,[]);
  data.profile = load(STORE_KEYS.profile,{});
  // collect blobs from IDB and convert to base64 (cautious for large files)
  data.blobs = [];
  const allKeys = [];
  data.news.forEach(n=>{ if(n.imageKey) allKeys.push({key:n.imageKey,type:'image'}); if(n.videoKey) allKeys.push({key:n.videoKey,type:'video'}); if(n.documentKey) allKeys.push({key:n.documentKey,type:'doc',name:n.documentName}); });
  const docs = load(STORE_KEYS.docs,[]); docs.forEach(d=>{ if(d.fileKey) allKeys.push({key:d.fileKey,type:'doc',name:d.title}); });
  for(const item of allKeys){
    try{
      const blob = await getBlobFromIDB(item.key);
      if(blob){
        const base64 = await readFileAsBase64(blob);
        data.blobs.push({key:item.key,type:item.type,name:item.name||'',data:base64});
      }
    }catch(e){ console.warn('fail collect blob', e); }
  }
  return data;
}

async function exportAllData(){
  try{
    const payload = await collectAllData();
    const blob = new Blob([JSON.stringify(payload)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `usd-backup-${Date.now()}.json`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    alert('Backup siap diunduh');
  }catch(e){ console.error(e); alert('Gagal export: '+e.message); }
}

async function importBackupFile(file){
  try{
    const text = await file.text(); const payload = JSON.parse(text);
    if(payload.profile) save(STORE_KEYS.profile,payload.profile);
    if(payload.students) save(STORE_KEYS.students,payload.students);
    if(payload.org) save(STORE_KEYS.org,payload.org);
    if(payload.agenda) save(STORE_KEYS.agenda,payload.agenda);
    if(payload.docs) save(STORE_KEYS.docs,payload.docs);
    if(payload.news) save(STORE_KEYS.news,payload.news);
    // restore blobs to idb
    if(Array.isArray(payload.blobs)){
      for(const b of payload.blobs){
        try{
          // create blob from base64
          const res = await fetch(b.data); const blob = await res.blob(); const key = await saveBlobToIDB(blob);
          // update references in news/docs
          (payload.news||[]).forEach(n=>{ if(n.imageKey==b.key) n.imageKey=key; if(n.videoKey==b.key) n.videoKey=key; if(n.documentKey==b.key) n.documentKey=key; });
          (payload.docs||[]).forEach(d=>{ if(d.fileKey==b.key) d.fileKey=key; });
        }catch(e){ console.warn('fail restore blob', e); }
      }
    }
    // save after adjusting
    save(STORE_KEYS.news, payload.news || load(STORE_KEYS.news,[]));
    save(STORE_KEYS.docs, payload.docs || load(STORE_KEYS.docs,[]));
    renderAll();
    alert('Import selesai');
  }catch(e){ console.error(e); alert('Gagal import: '+e.message); }
}

/* Events bind */
function setupBindings(){ 
  document.getElementById('admin-toggle').addEventListener('click', ()=>{ if(isAdmin){ isAdmin=false; toggleAdminUI(); } else openAdminModal(); });
  document.getElementById('admin-cancel').addEventListener('click', closeAdminModal);
  document.getElementById('admin-login').addEventListener('click', loginAdmin);
  document.getElementById('add-news').addEventListener('click', addNews);
  document.getElementById('upload-doc').addEventListener('click', uploadDoc);
  
  // Edit modal bindings (admin only)
  const editClose = document.getElementById('edit-news-close');
  if(editClose) editClose.addEventListener('click', closeEditNews);
  const editCancel = document.getElementById('edit-news-cancel');
  if(editCancel) editCancel.addEventListener('click', closeEditNews);
  const editSave = document.getElementById('edit-news-save');
  if(editSave) editSave.addEventListener('click', saveEditNews);
  const editModal = document.getElementById('edit-news-modal');
  if(editModal) editModal.addEventListener('click', (e)=>{ if(e.target.id === 'edit-news-modal') closeEditNews(); });
  
  // Share modal
  document.getElementById('share-close').addEventListener('click', closeShareModal);
  document.getElementById('share-cancel').addEventListener('click', closeShareModal);
  document.getElementById('share-whatsapp').addEventListener('click', () => {
    shareToWhatsApp(sharingNewsIndex);
    logShareAction(sharingNewsIndex, 'WhatsApp');
  });
  document.getElementById('share-facebook').addEventListener('click', () => {
    shareToFacebook(sharingNewsIndex);
    logShareAction(sharingNewsIndex, 'Facebook');
  });
  document.getElementById('share-instagram').addEventListener('click', () => {
    shareToInstagram(sharingNewsIndex);
    logShareAction(sharingNewsIndex, 'Instagram');
  });
  
  // Auto share to all
  document.getElementById('share-auto').addEventListener('change', (e) => {
    if(e.target.checked) {
      shareAutomatic(sharingNewsIndex);
      e.target.checked = false;
    }
  });
  
  // Close modal when clicking outside (share modal)
  document.getElementById('share-modal').addEventListener('click', (e) => {
    if(e.target.id === 'share-modal') closeShareModal();
  });
  
  // Backup / Export / Import
  const exportBtn = document.createElement('button'); exportBtn.className='btn small'; exportBtn.textContent='Export Semua'; exportBtn.addEventListener('click', exportAllData);
  const importBtn = document.createElement('button'); importBtn.className='btn small muted'; importBtn.textContent='Import Backup';
  const importInput = document.createElement('input'); importInput.type='file'; importInput.accept='application/json'; importInput.style.display='none';
  importBtn.addEventListener('click', ()=>importInput.click()); importInput.addEventListener('change', e=>{ if(e.target.files[0]) importBackupFile(e.target.files[0]); });
  document.querySelector('.header-inner').appendChild(exportBtn); document.querySelector('.header-inner').appendChild(importBtn); document.body.appendChild(importInput);
  document.getElementById('filter-year').addEventListener('change', ()=>renderStudents());
  const searchEl = document.getElementById('students-search'); if(searchEl) searchEl.addEventListener('input', ()=>renderStudents());
  const addStudBtn = document.getElementById('add-student'); if(addStudBtn) addStudBtn.addEventListener('click', addOrSaveStudent);
  const cancelStud = document.getElementById('cancel-student-edit'); if(cancelStud) cancelStud.addEventListener('click', (e)=>{ e.preventDefault(); clearStudentForm(); });
  const importStudentsBtn = document.getElementById('import-students-btn'); const importFile = document.getElementById('students-import-file'); const importReplace = document.getElementById('import-replace');
  if(importStudentsBtn) importStudentsBtn.addEventListener('click', ()=>{ const f = importFile && importFile.files[0]; importStudentsFile(f, !!(importReplace && importReplace.checked)); });
  const resetEmptyBtn = document.getElementById('reset-empty'); if(resetEmptyBtn) resetEmptyBtn.addEventListener('click', resetStudentsEmpty);
  const restoreBtn = document.getElementById('restore-sample'); if(restoreBtn) restoreBtn.addEventListener('click', restoreSampleStudents);
  
  // Org structure (admin)
  const addOrgBtn = document.getElementById('add-org'); if(addOrgBtn) addOrgBtn.addEventListener('click', addOrSaveOrg);
  const cancelOrgBtn = document.getElementById('cancel-org-edit'); if(cancelOrgBtn) cancelOrgBtn.addEventListener('click', (e)=>{ e.preventDefault(); clearOrgForm(); });
  
  const importOrgFileBtn = document.getElementById('import-org-btn'); const orgFileInput = document.getElementById('org-import-file'); const orgImportReplace = document.getElementById('org-import-replace');
  if(importOrgFileBtn) importOrgFileBtn.addEventListener('click', ()=>{ const f = orgFileInput && orgFileInput.files[0]; importOrgFile(f, !!(orgImportReplace && orgImportReplace.checked)); });
  const resetOrgEmptyBtn = document.getElementById('reset-org-empty'); if(resetOrgEmptyBtn) resetOrgEmptyBtn.addEventListener('click', resetOrgEmpty);
  const restoreOrgBtn = document.getElementById('restore-org-sample'); if(restoreOrgBtn) restoreOrgBtn.addEventListener('click', restoreSampleOrg);
  
  document.getElementById('save-profile').addEventListener('click', saveProfile);
  const deleteProfileBtn = document.getElementById('delete-profile'); if(deleteProfileBtn) deleteProfileBtn.addEventListener('click', deleteProfile);
  
  // Footer settings
  const saveFooterBtn = document.getElementById('save-footer'); if(saveFooterBtn) saveFooterBtn.addEventListener('click', saveFooterSettings);
  const resetFooterBtn = document.getElementById('reset-footer'); if(resetFooterBtn) resetFooterBtn.addEventListener('click', resetFooter);
  // Header admin bindings
  const saveHeaderBtn = document.getElementById('save-header'); if(saveHeaderBtn) saveHeaderBtn.addEventListener('click', saveHeaderSettings);
  const deleteHeaderBtn = document.getElementById('delete-header'); if(deleteHeaderBtn) deleteHeaderBtn.addEventListener('click', deleteHeaderSettings);
  const headerBgInput = document.getElementById('header-bg'); if(headerBgInput) headerBgInput.addEventListener('change', (e)=>{ handleHeaderBgPreview(e.target.files[0]); });
  const headerLogoInput = document.getElementById('header-logo'); if(headerLogoInput) headerLogoInput.addEventListener('change', (e)=>{ handleHeaderLogoPreview(e.target.files[0]); });
}

/* Init */
ensureSampleData(); 
setTimeout(() => {
  initQuill();
  setupBindings(); 
  initVisitorCounter();
  renderAll();
  // Auto sync calendar on load (silent)
  syncAcademicCalendar(false);
  // Periodic sync every hour (silent)
  setInterval(() => syncAcademicCalendar(false), 60 * 60 * 1000);
}, 100);