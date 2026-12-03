import { expect,test } from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    class UninstalledPack {
      static async available() { return 'unavailable'; }
      processLocally=false;
    }
    document.addEventListener('DOMContentLoaded',()=>{
      document.documentElement.dataset.microphoneRequests='0';
    });
    Object.defineProperty(window,'SpeechRecognition',{value:UninstalledPack});
    Object.defineProperty(navigator,'mediaDevices',{value:{
      async getUserMedia() {
        document.documentElement.dataset.microphoneRequests='1';
        throw new DOMException('Microphone test denied','NotAllowedError');
      }
    }});
  });
});

test('Auto offers Whisper after a local pack check without requesting the model or microphone',async({page,context})=>{
  const modelRequests:string[]=[];
  context.on('request',request=>{
    if(/huggingface\.co|voice-whisper|\/voice-runtime/.test(request.url())) modelRequests.push(request.url());
  });
  await page.goto('/?qa');
  await page.getByRole('button',{name:'Settings'}).click();
  await expect(page.locator('[data-setting=voice]')).not.toBeChecked();
  await expect(page.locator('[data-setting=voiceEngine]')).toHaveValue('auto');
  await page.locator('[data-setting=voice]').check();
  await page.getByRole('button',{name:'Back'}).click();
  await page.getByRole('button',{name:'Start Adventure'}).click();
  await page.getByRole('button',{name:'Speak a Command'}).click();
  const offer=page.getByRole('button',{name:'Download Voice Model'});
  const unsupported=page.getByText('This browser cannot run the local AI voice model.');
  await expect(offer.or(unsupported)).toBeVisible({timeout:15000});
  expect(modelRequests).toEqual([]);
  await expect(page.locator('html')).toHaveAttribute('data-microphone-requests','0');
});

test('a failed Whisper asset request offers a retry while the adventure remains available',async({page})=>{
  await page.addInitScript(()=>{
    const fetchAsset=window.fetch.bind(window);
    window.fetch=(resource,options)=>{
      if(String(resource)==='/voice-capture-v1.js') return Promise.reject(new TypeError('Test network failure'));
      return fetchAsset(resource,options);
    };
  });
  await page.goto('/?qa');
  await page.getByRole('button',{name:'Settings'}).click();
  await page.locator('[data-setting=voice]').check();
  await page.locator('[data-setting=voiceEngine]').selectOption('whisper');
  const offer=page.getByRole('button',{name:'Download Voice Model'});
  const unsupported=page.getByText('This browser cannot run the local AI voice model.');
  await expect(offer.or(unsupported)).toBeVisible({timeout:15000});
  if(await offer.isVisible()) {
    await offer.click();
    await expect(page.getByRole('button',{name:'Retry Voice Download'})).toBeVisible({timeout:15000});
  }
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await expect(page.getByRole('button',{name:'Start Adventure'})).toBeEnabled();
});
