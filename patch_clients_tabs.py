import re

with open('src/components/ClientsView.tsx', 'r') as f:
    content = f.read()

# Match the 'documents' block
pattern_documents = r"\{activeClientTab === 'documents' && \([\s\S]*?\}\)[\s\S]*?(?=\{activeClientTab === 'claims')"
content = re.sub(pattern_documents, "", content)

# Match the 'audit' block
pattern_audit = r"\{activeClientTab === 'audit' && \([\s\S]*?\}\)\n              \}\)\n            </div>"
# Let's be simpler, we know activeClientTab === 'audit' is the last tab.
pattern_audit = r"\{activeClientTab === 'audit' && \([\s\S]*?\}\)\n            </div>"
content = re.sub(pattern_audit, "</div>", content)

with open('src/components/ClientsView.tsx', 'w') as f:
    f.write(content)
